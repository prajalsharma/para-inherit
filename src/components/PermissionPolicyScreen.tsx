/**
 * Permission Policy Screen Component
 *
 * Allows parents to configure:
 * - Merchant allowlist (addresses that can receive funds)
 * - Blocked actions (what the child cannot do)
 * - Spending limits
 * - Chain restrictions (fixed to Base)
 *
 * @see https://docs.getpara.com/v2/react/guides/permissions
 * @see https://docs.getpara.com/v2/concepts/universal-embedded-wallets
 */

import { useState } from 'react';
import { usePermissions } from '../contexts/PermissionContext';
import { useParaAuth } from '../hooks/useParaAuth';
import type {
  BlockedAction,
  ApprovedMerchant,
} from '../types/permissions';
import { BASE_CHAIN_ID } from '../types/permissions';
import { getBlockedActionDescription, parseEthToWei, formatWeiToEth } from '../utils/permissionEnforcement';
import styles from './PermissionPolicyScreen.module.css';

/**
 * All available blocked actions for the allowance wallet
 * CONTRACT_DEPLOY and TRANSFER_OUTSIDE_ALLOWLIST are required for security
 */
const ALL_BLOCKED_ACTIONS: BlockedAction[] = [
  'CONTRACT_DEPLOY',
  'TRANSFER_OUTSIDE_ALLOWLIST',
  'CONTRACT_INTERACTION',
  'SIGN_ARBITRARY_MESSAGE',
  'APPROVE_TOKEN_SPEND',
  'NFT_TRANSFER',
];

/**
 * Required blocked actions that cannot be disabled
 * These are critical security rules for the allowance wallet
 */
const REQUIRED_BLOCKED_ACTIONS: BlockedAction[] = [
  'CONTRACT_DEPLOY',
  'TRANSFER_OUTSIDE_ALLOWLIST',
];

export function PermissionPolicyScreen() {
  const {
    currentPolicy,
    updatePolicy,
    addMerchantToAllowlist,
    removeMerchantFromAllowlist,
    toggleBlockedAction,
    linkChildToPolicy,
  } = usePermissions();
  const { createWallet } = useParaAuth();

  const [showAddMerchant, setShowAddMerchant] = useState(false);
  const [showPolicyPreview, setShowPolicyPreview] = useState(false);
  const [isCreatingChildWallet, setIsCreatingChildWallet] = useState(false);
  const [newMerchant, setNewMerchant] = useState({
    name: '',
    address: '',
    description: '',
    maxAmount: '',
  });

  if (!currentPolicy) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <h2>No Policy Found</h2>
          <p>Please complete the onboarding process first.</p>
        </div>
      </div>
    );
  }

  const handleAddMerchant = () => {
    if (!newMerchant.name || !newMerchant.address) return;

    // Validate address format
    if (!newMerchant.address.match(/^0x[a-fA-F0-9]{40}$/)) {
      alert('Please enter a valid Ethereum address (0x...)');
      return;
    }

    const merchant: ApprovedMerchant = {
      id: `merchant-${Date.now()}`,
      name: newMerchant.name,
      address: newMerchant.address,
      description: newMerchant.description || undefined,
      maxTransactionAmount: newMerchant.maxAmount
        ? parseEthToWei(newMerchant.maxAmount)
        : undefined,
      approvedChains: [BASE_CHAIN_ID], // Fixed to Base
    };

    addMerchantToAllowlist(currentPolicy.id, merchant);
    setNewMerchant({ name: '', address: '', description: '', maxAmount: '' });
    setShowAddMerchant(false);
  };

  const handleToggleBlockedAction = (action: BlockedAction) => {
    // Prevent disabling required security actions
    if (REQUIRED_BLOCKED_ACTIONS.includes(action) && currentPolicy.blockedActions.includes(action)) {
      alert(`"${action.replace(/_/g, ' ')}" is required for security and cannot be disabled.`);
      return;
    }
    toggleBlockedAction(currentPolicy.id, action);
  };

  const handleUpdateMaxTransaction = (ethAmount: string) => {
    const weiAmount = ethAmount ? parseEthToWei(ethAmount) : undefined;
    updatePolicy(currentPolicy.id, { maxTransactionAmount: weiAmount });
  };

  /**
   * Create a child wallet using Para SDK
   * The wallet is created on Base chain with the configured permissions
   *
   * @see https://docs.getpara.com/v2/concepts/universal-embedded-wallets
   */
  const handleCreateChildWallet = async () => {
    setIsCreatingChildWallet(true);
    try {
      const childWallet = await createWallet('EVM');
      if (childWallet) {
        linkChildToPolicy(currentPolicy.id, childWallet.address);
        alert(`Child wallet created: ${childWallet.address}`);
      }
    } catch (error) {
      console.error('Error creating child wallet:', error);
      alert('Failed to create child wallet. Please try again.');
    } finally {
      setIsCreatingChildWallet(false);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1>Permission Policy</h1>
        <p className={styles.subtitle}>
          Configure what your child can and cannot do with their allowance on Base.
        </p>
      </header>

      {/* Policy Info */}
      <section className={styles.section}>
        <h2>Policy Details</h2>
        <div className={styles.policyInfo}>
          <div className={styles.infoRow}>
            <span className={styles.label}>Policy Name:</span>
            <span>{currentPolicy.name}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.label}>Network:</span>
            <span className={styles.chainBadge}>Base (Chain ID: {BASE_CHAIN_ID})</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.label}>Status:</span>
            <span className={currentPolicy.isActive ? styles.active : styles.inactive}>
              {currentPolicy.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.label}>Parent Wallet:</span>
            <code className={styles.address}>{currentPolicy.parentWalletAddress}</code>
          </div>
          {currentPolicy.childWalletAddress && (
            <div className={styles.infoRow}>
              <span className={styles.label}>Child Wallet:</span>
              <code className={styles.address}>{currentPolicy.childWalletAddress}</code>
            </div>
          )}
        </div>
      </section>

      {/* Merchant Allowlist */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Approved Merchants</h2>
          <button
            className={styles.addButton}
            onClick={() => setShowAddMerchant(true)}
          >
            + Add Merchant
          </button>
        </div>
        <p className={styles.sectionDescription}>
          Only these addresses can receive funds from the child wallet.
          Transfers to any other address will be blocked.
        </p>

        {showAddMerchant && (
          <div className={styles.addMerchantForm}>
            <h3>Add New Merchant</h3>
            <div className={styles.formGroup}>
              <label>Name *</label>
              <input
                type="text"
                value={newMerchant.name}
                onChange={(e) =>
                  setNewMerchant({ ...newMerchant, name: e.target.value })
                }
                placeholder="e.g., Gaming Store"
              />
            </div>
            <div className={styles.formGroup}>
              <label>Wallet Address *</label>
              <input
                type="text"
                value={newMerchant.address}
                onChange={(e) =>
                  setNewMerchant({ ...newMerchant, address: e.target.value })
                }
                placeholder="0x..."
              />
              <p className={styles.hint}>Enter a valid Ethereum address on Base</p>
            </div>
            <div className={styles.formGroup}>
              <label>Description</label>
              <input
                type="text"
                value={newMerchant.description}
                onChange={(e) =>
                  setNewMerchant({ ...newMerchant, description: e.target.value })
                }
                placeholder="Optional description"
              />
            </div>
            <div className={styles.formGroup}>
              <label>Max Transaction (ETH)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={newMerchant.maxAmount}
                onChange={(e) =>
                  setNewMerchant({ ...newMerchant, maxAmount: e.target.value })
                }
                placeholder="Leave empty for no limit"
              />
            </div>
            <div className={styles.formActions}>
              <button
                className={styles.cancelButton}
                onClick={() => setShowAddMerchant(false)}
              >
                Cancel
              </button>
              <button
                className={styles.saveButton}
                onClick={handleAddMerchant}
                disabled={!newMerchant.name || !newMerchant.address}
              >
                Add Merchant
              </button>
            </div>
          </div>
        )}

        <div className={styles.merchantList}>
          {currentPolicy.allowlist.length === 0 ? (
            <div className={styles.emptyList}>
              <p>No merchants added yet.</p>
              <p className={styles.hint}>
                Add merchants to allow your child to send funds to them.
              </p>
            </div>
          ) : (
            currentPolicy.allowlist.map((merchant) => (
              <div key={merchant.id} className={styles.merchantCard}>
                <div className={styles.merchantInfo}>
                  <h4>{merchant.name}</h4>
                  <code className={styles.merchantAddress}>{merchant.address}</code>
                  {merchant.description && (
                    <p className={styles.merchantDescription}>
                      {merchant.description}
                    </p>
                  )}
                  {merchant.maxTransactionAmount && (
                    <p className={styles.merchantLimit}>
                      Max per tx: {formatWeiToEth(merchant.maxTransactionAmount)} ETH
                    </p>
                  )}
                </div>
                <button
                  className={styles.removeButton}
                  onClick={() =>
                    removeMerchantFromAllowlist(currentPolicy.id, merchant.id)
                  }
                >
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Blocked Actions */}
      <section className={styles.section}>
        <h2>Blocked Actions</h2>
        <p className={styles.sectionDescription}>
          Select actions that should be blocked for the child account.
          Some actions are required for security.
        </p>

        <div className={styles.blockedActionsList}>
          {ALL_BLOCKED_ACTIONS.map((action) => {
            const isRequired = REQUIRED_BLOCKED_ACTIONS.includes(action);
            const isBlocked = currentPolicy.blockedActions.includes(action);

            return (
              <label
                key={action}
                className={`${styles.actionToggle} ${isRequired ? styles.requiredAction : ''}`}
              >
                <input
                  type="checkbox"
                  checked={isBlocked}
                  onChange={() => handleToggleBlockedAction(action)}
                  disabled={isRequired && isBlocked}
                />
                <span className={styles.toggleSlider}></span>
                <div className={styles.actionInfo}>
                  <span className={styles.actionName}>
                    {action.replace(/_/g, ' ')}
                    {isRequired && <span className={styles.requiredBadge}>Required</span>}
                  </span>
                  <span className={styles.actionDescription}>
                    {getBlockedActionDescription(action)}
                  </span>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {/* Spending Limits */}
      <section className={styles.section}>
        <h2>Spending Limits</h2>
        <p className={styles.sectionDescription}>
          Set maximum transaction amounts.
        </p>

        <div className={styles.formGroup}>
          <label>Max Transaction Amount (ETH)</label>
          <input
            type="number"
            step="0.001"
            min="0"
            defaultValue={
              currentPolicy.maxTransactionAmount
                ? formatWeiToEth(currentPolicy.maxTransactionAmount)
                : ''
            }
            onChange={(e) => handleUpdateMaxTransaction(e.target.value)}
            placeholder="Leave empty for no limit"
          />
          <p className={styles.hint}>
            The child cannot send more than this amount in a single transaction.
          </p>
        </div>
      </section>

      {/* Create/Link Child Wallet */}
      <section className={styles.section}>
        <h2>Child Wallet</h2>
        <p className={styles.sectionDescription}>
          Create a new child wallet or link an existing one to this policy.
        </p>

        {currentPolicy.childWalletAddress ? (
          <div className={styles.linkedStatus}>
            <span className={styles.linkedIcon}>✓</span>
            <div>
              <p>Child wallet linked!</p>
              <code>{currentPolicy.childWalletAddress}</code>
            </div>
          </div>
        ) : (
          <div className={styles.childWalletOptions}>
            <button
              className={styles.createWalletButton}
              onClick={handleCreateChildWallet}
              disabled={isCreatingChildWallet}
            >
              {isCreatingChildWallet ? 'Creating...' : 'Create Child Wallet'}
            </button>
            <div className={styles.orDivider}>
              <span>or</span>
            </div>
            <LinkChildSection policyId={currentPolicy.id} />
          </div>
        )}
      </section>

      {/* Policy Preview */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Review Policy</h2>
          <button
            className={styles.previewButton}
            onClick={() => setShowPolicyPreview(!showPolicyPreview)}
          >
            {showPolicyPreview ? 'Hide Preview' : 'Show Preview'}
          </button>
        </div>

        {showPolicyPreview && (
          <PolicyPreview policy={currentPolicy} />
        )}
      </section>

      <footer className={styles.footer}>
        <p>
          Learn more about{' '}
          <a
            href="https://docs.getpara.com/v2/react/guides/permissions"
            target="_blank"
            rel="noopener noreferrer"
          >
            Para Permissions
          </a>
        </p>
      </footer>
    </div>
  );
}

/**
 * Policy Preview Component
 *
 * Shows a summary of the policy configuration for confirmation
 */
function PolicyPreview({ policy }: { policy: NonNullable<ReturnType<typeof usePermissions>['currentPolicy']> }) {
  return (
    <div className={styles.policyPreview}>
      <h3>Policy Summary</h3>

      <div className={styles.previewSection}>
        <h4>Network</h4>
        <p>Base (Chain ID: {BASE_CHAIN_ID})</p>
      </div>

      <div className={styles.previewSection}>
        <h4>Approved Merchants ({policy.allowlist.length})</h4>
        {policy.allowlist.length === 0 ? (
          <p className={styles.previewWarning}>
            No merchants approved. Child cannot send funds to anyone.
          </p>
        ) : (
          <ul>
            {policy.allowlist.map((m) => (
              <li key={m.id}>
                {m.name} - {m.address.slice(0, 10)}...
                {m.maxTransactionAmount && ` (max: ${formatWeiToEth(m.maxTransactionAmount)} ETH)`}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.previewSection}>
        <h4>Blocked Actions ({policy.blockedActions.length})</h4>
        <ul>
          {policy.blockedActions.map((action) => (
            <li key={action}>{action.replace(/_/g, ' ')}</li>
          ))}
        </ul>
      </div>

      {policy.maxTransactionAmount && (
        <div className={styles.previewSection}>
          <h4>Max Transaction</h4>
          <p>{formatWeiToEth(policy.maxTransactionAmount)} ETH</p>
        </div>
      )}

      <div className={styles.previewSection}>
        <h4>Status</h4>
        <p className={policy.isActive ? styles.active : styles.inactive}>
          {policy.isActive ? 'Active' : 'Inactive'}
        </p>
      </div>
    </div>
  );
}

/**
 * Component for linking existing child account to policy
 */
function LinkChildSection({ policyId }: { policyId: string }) {
  const { linkChildToPolicy } = usePermissions();
  const [childAddress, setChildAddress] = useState('');
  const [linked, setLinked] = useState(false);
  const [error, setError] = useState('');

  const handleLink = () => {
    if (!childAddress) return;

    // Validate address format
    if (!childAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
      setError('Please enter a valid Ethereum address (0x...)');
      return;
    }

    linkChildToPolicy(policyId, childAddress);
    setLinked(true);
    setChildAddress('');
    setError('');
  };

  if (linked) {
    return (
      <div className={styles.successMessage}>
        <span>✓</span> Child account linked successfully!
      </div>
    );
  }

  return (
    <div className={styles.linkForm}>
      <div className={styles.formGroup}>
        <label>Link Existing Wallet Address</label>
        <input
          type="text"
          value={childAddress}
          onChange={(e) => {
            setChildAddress(e.target.value);
            setError('');
          }}
          placeholder="0x..."
        />
        {error && <p className={styles.errorText}>{error}</p>}
      </div>
      <button
        className={styles.linkButton}
        onClick={handleLink}
        disabled={!childAddress}
      >
        Link Child Account
      </button>
    </div>
  );
}
