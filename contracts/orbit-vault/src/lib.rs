#![no_std]

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, BytesN, Env,
    String, Symbol, Vec,
};

const VAULT_COUNT_KEY: Symbol = symbol_short!("V_CNT");

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    VaultNotFound = 1,
    InvalidMilestones = 2,
    AmountMismatch = 3,
    AlreadyFunded = 4,
    NotFunded = 5,
    InvalidMilestoneIndex = 6,
    MilestoneAlreadyReleased = 7,
    ProofRequired = 8,
    PolicyCheckFailed = 9,
    RiskScoreTooHigh = 10,
    VaultClosed = 11,
    NothingToRefund = 12,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum MilestoneStatus {
    Pending,
    ProofSubmitted,
    PolicyApproved,
    PolicyBlocked,
    Released,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MilestoneInput {
    pub title: String,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Milestone {
    pub title: String,
    pub amount: i128,
    pub status: MilestoneStatus,
    pub proof_hash: Option<BytesN<32>>,
    pub policy_hash: Option<BytesN<32>>,
    pub risk_score: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Vault {
    pub id: u64,
    pub depositor: Address,
    pub beneficiary: Address,
    pub guardian: Address,
    pub token: Address,
    pub total_amount: i128,
    pub released_amount: i128,
    pub max_risk_score: u32,
    pub funded: bool,
    pub closed: bool,
    pub milestones: Vec<Milestone>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    Vault(u64),
}

#[contract]
pub struct OrbitVaultContract;

#[contractimpl]
impl OrbitVaultContract {
    /// Create a new programmable milestone escrow vault with an AI/Guardian risk ceiling.
    pub fn create_vault(
        env: Env,
        depositor: Address,
        beneficiary: Address,
        guardian: Address,
        token: Address,
        total_amount: i128,
        max_risk_score: u32,
        milestone_inputs: Vec<MilestoneInput>,
    ) -> Result<u64, VaultError> {
        depositor.require_auth();

        if milestone_inputs.is_empty() || total_amount <= 0 || max_risk_score > 100 {
            return Err(VaultError::InvalidMilestones);
        }

        let mut sum: i128 = 0;
        let mut milestones: Vec<Milestone> = Vec::new(&env);

        for item in milestone_inputs.iter() {
            if item.amount <= 0 {
                return Err(VaultError::InvalidMilestones);
            }
            sum = sum.checked_add(item.amount).ok_or(VaultError::InvalidMilestones)?;
            milestones.push_back(Milestone {
                title: item.title,
                amount: item.amount,
                status: MilestoneStatus::Pending,
                proof_hash: None,
                policy_hash: None,
                risk_score: 0,
            });
        }

        if sum != total_amount {
            return Err(VaultError::AmountMismatch);
        }

        let next_id: u64 = env
            .storage()
            .instance()
            .get(&VAULT_COUNT_KEY)
            .unwrap_or(0u64)
            + 1;

        let vault = Vault {
            id: next_id,
            depositor,
            beneficiary,
            guardian,
            token,
            total_amount,
            released_amount: 0,
            max_risk_score,
            funded: false,
            closed: false,
            milestones,
        };

        env.storage().persistent().set(&DataKey::Vault(next_id), &vault);
        env.storage().instance().set(&VAULT_COUNT_KEY, &next_id);

        Ok(next_id)
    }

    /// Fund the vault by transferring `total_amount` of the Stellar Asset Contract token into escrow.
    pub fn deposit(env: Env, vault_id: u64) -> Result<(), VaultError> {
        let mut vault = Self::load_vault(&env, vault_id)?;
        vault.depositor.require_auth();

        if vault.closed {
            return Err(VaultError::VaultClosed);
        }
        if vault.funded {
            return Err(VaultError::AlreadyFunded);
        }

        let token_client = token::Client::new(&env, &vault.token);
        token_client.transfer(
            &vault.depositor,
            &env.current_contract_address(),
            &vault.total_amount,
        );

        vault.funded = true;
        env.storage().persistent().set(&DataKey::Vault(vault_id), &vault);
        Ok(())
    }

    /// Beneficiary submits a 32-byte SHA-256 proof hash of the milestone deliverable.
    pub fn submit_deliverable(
        env: Env,
        vault_id: u64,
        milestone_index: u32,
        proof_hash: BytesN<32>,
    ) -> Result<(), VaultError> {
        let mut vault = Self::load_vault(&env, vault_id)?;
        vault.beneficiary.require_auth();

        if vault.closed {
            return Err(VaultError::VaultClosed);
        }
        if !vault.funded {
            return Err(VaultError::NotFunded);
        }

        let mut milestone = vault
            .milestones
            .get(milestone_index)
            .ok_or(VaultError::InvalidMilestoneIndex)?;

        if milestone.status == MilestoneStatus::Released || milestone.status == MilestoneStatus::Refunded {
            return Err(VaultError::MilestoneAlreadyReleased);
        }

        milestone.proof_hash = Some(proof_hash);
        milestone.status = MilestoneStatus::ProofSubmitted;
        vault.milestones.set(milestone_index, milestone);

        env.storage().persistent().set(&DataKey::Vault(vault_id), &vault);
        Ok(())
    }

    /// AI Policy Copilot / Guardian attests a risk score (0-100) and policy evaluation digest on-chain.
    pub fn attest_policy(
        env: Env,
        vault_id: u64,
        milestone_index: u32,
        risk_score: u32,
        passed: bool,
        policy_hash: BytesN<32>,
    ) -> Result<(), VaultError> {
        let mut vault = Self::load_vault(&env, vault_id)?;
        vault.guardian.require_auth();

        if vault.closed {
            return Err(VaultError::VaultClosed);
        }
        if !vault.funded {
            return Err(VaultError::NotFunded);
        }

        let mut milestone = vault
            .milestones
            .get(milestone_index)
            .ok_or(VaultError::InvalidMilestoneIndex)?;

        if milestone.proof_hash.is_none() {
            return Err(VaultError::ProofRequired);
        }
        if milestone.status == MilestoneStatus::Released || milestone.status == MilestoneStatus::Refunded {
            return Err(VaultError::MilestoneAlreadyReleased);
        }

        milestone.risk_score = risk_score;
        milestone.policy_hash = Some(policy_hash);
        milestone.status = if passed && risk_score <= vault.max_risk_score {
            MilestoneStatus::PolicyApproved
        } else {
            MilestoneStatus::PolicyBlocked
        };

        vault.milestones.set(milestone_index, milestone);
        env.storage().persistent().set(&DataKey::Vault(vault_id), &vault);
        Ok(())
    }

    /// Release an approved milestone tranche to the beneficiary.
    pub fn release_milestone(
        env: Env,
        vault_id: u64,
        milestone_index: u32,
    ) -> Result<i128, VaultError> {
        let mut vault = Self::load_vault(&env, vault_id)?;
        vault.depositor.require_auth();

        if vault.closed {
            return Err(VaultError::VaultClosed);
        }
        if !vault.funded {
            return Err(VaultError::NotFunded);
        }

        let mut milestone = vault
            .milestones
            .get(milestone_index)
            .ok_or(VaultError::InvalidMilestoneIndex)?;

        if milestone.status == MilestoneStatus::Released || milestone.status == MilestoneStatus::Refunded {
            return Err(VaultError::MilestoneAlreadyReleased);
        }
        if milestone.status != MilestoneStatus::PolicyApproved {
            return Err(VaultError::PolicyCheckFailed);
        }
        if milestone.risk_score > vault.max_risk_score {
            return Err(VaultError::RiskScoreTooHigh);
        }

        let payout = milestone.amount;
        let token_client = token::Client::new(&env, &vault.token);
        token_client.transfer(&env.current_contract_address(), &vault.beneficiary, &payout);

        milestone.status = MilestoneStatus::Released;
        vault.milestones.set(milestone_index, milestone);
        vault.released_amount += payout;

        if vault.released_amount >= vault.total_amount {
            vault.closed = true;
        }

        env.storage().persistent().set(&DataKey::Vault(vault_id), &vault);
        Ok(payout)
    }

    /// Depositor refunds all unreleased milestones and closes the vault.
    pub fn cancel_and_refund(env: Env, vault_id: u64) -> Result<i128, VaultError> {
        let mut vault = Self::load_vault(&env, vault_id)?;
        vault.depositor.require_auth();

        if vault.closed {
            return Err(VaultError::VaultClosed);
        }

        let remaining = vault.total_amount - vault.released_amount;
        if vault.funded && remaining > 0 {
            let token_client = token::Client::new(&env, &vault.token);
            token_client.transfer(&env.current_contract_address(), &vault.depositor, &remaining);
        } else if remaining <= 0 {
            return Err(VaultError::NothingToRefund);
        }

        for idx in 0..vault.milestones.len() {
            if let Some(mut m) = vault.milestones.get(idx) {
                if m.status != MilestoneStatus::Released {
                    m.status = MilestoneStatus::Refunded;
                    vault.milestones.set(idx, m);
                }
            }
        }

        vault.closed = true;
        env.storage().persistent().set(&DataKey::Vault(vault_id), &vault);
        Ok(if vault.funded { remaining } else { 0 })
    }

    pub fn get_vault(env: Env, vault_id: u64) -> Result<Vault, VaultError> {
        Self::load_vault(&env, vault_id)
    }

    pub fn get_vault_count(env: Env) -> u64 {
        env.storage().instance().get(&VAULT_COUNT_KEY).unwrap_or(0u64)
    }

    fn load_vault(env: &Env, vault_id: u64) -> Result<Vault, VaultError> {
        env.storage()
            .persistent()
            .get(&DataKey::Vault(vault_id))
            .ok_or(VaultError::VaultNotFound)
    }
}

#[cfg(test)]
mod test {
    use super::*;
    use soroban_sdk::{
        testutils::Address as _,
        token::{Client as TokenClient, StellarAssetClient},
        Env,
    };

    #[test]
    fn test_full_milestone_escrow_lifecycle() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register(OrbitVaultContract, ());
        let client = OrbitVaultContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let depositor = Address::generate(&env);
        let beneficiary = Address::generate(&env);
        let guardian = Address::generate(&env);

        let token_addr = env.register_stellar_asset_contract_v2(admin.clone()).address();
        let stellar_asset = StellarAssetClient::new(&env, &token_addr);
        let token = TokenClient::new(&env, &token_addr);
        stellar_asset.mint(&depositor, &10_000);

        let mut inputs = Vec::new(&env);
        inputs.push_back(MilestoneInput {
            title: String::from_str(&env, "Architecture & Spec"),
            amount: 4_000,
        });
        inputs.push_back(MilestoneInput {
            title: String::from_str(&env, "Mainnet Deployment"),
            amount: 6_000,
        });

        let vault_id = client.create_vault(
            &depositor,
            &beneficiary,
            &guardian,
            &token_addr,
            &10_000,
            &35,
            &inputs,
        );
        assert_eq!(vault_id, 1);
        assert_eq!(client.get_vault_count(), 1);

        client.deposit(&vault_id);
        assert_eq!(token.balance(&depositor), 0);
        assert_eq!(token.balance(&contract_id), 10_000);

        let proof = BytesN::from_array(&env, &[7u8; 32]);
        let policy = BytesN::from_array(&env, &[9u8; 32]);

        client.submit_deliverable(&vault_id, &0, &proof);
        client.attest_policy(&vault_id, &0, &18, &true, &policy);
        let released = client.release_milestone(&vault_id, &0);
        assert_eq!(released, 4_000);
        assert_eq!(token.balance(&beneficiary), 4_000);

        // Refund remaining unreleased milestone
        let refunded = client.cancel_and_refund(&vault_id);
        assert_eq!(refunded, 6_000);
        assert_eq!(token.balance(&depositor), 6_000);

        let vault = client.get_vault(&vault_id);
        assert!(vault.closed);
    }

    #[test]
    fn test_high_risk_policy_blocks_release() {
        let env = Env::default();
        env.mock_all_auths();

        let contract_id = env.register(OrbitVaultContract, ());
        let client = OrbitVaultContractClient::new(&env, &contract_id);

        let admin = Address::generate(&env);
        let depositor = Address::generate(&env);
        let beneficiary = Address::generate(&env);
        let guardian = Address::generate(&env);

        let token_addr = env.register_stellar_asset_contract_v2(admin).address();
        StellarAssetClient::new(&env, &token_addr).mint(&depositor, &5_000);

        let mut inputs = Vec::new(&env);
        inputs.push_back(MilestoneInput {
            title: String::from_str(&env, "Security Audit"),
            amount: 5_000,
        });

        let vault_id = client.create_vault(
            &depositor,
            &beneficiary,
            &guardian,
            &token_addr,
            &5_000,
            &30,
            &inputs,
        );
        client.deposit(&vault_id);
        client.submit_deliverable(&vault_id, &0, &BytesN::from_array(&env, &[1u8; 32]));
        client.attest_policy(&vault_id, &0, &82, &false, &BytesN::from_array(&env, &[2u8; 32]));

        let res = client.try_release_milestone(&vault_id, &0);
        assert!(res.is_err());
    }
}
