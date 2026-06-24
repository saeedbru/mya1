import React, { useState, useEffect } from 'react';
import { t } from '../../i18n';
import UserInput from '../inputTypeDetector.jsx';
import styles from './VisibilityManager.module.css';

/**
 * VisibilityManager Component
 * 
 * Manages visibility settings and ACL (Access Control Lists) for entities
 * Supports: Projects, Activities, Resources
 */
const VisibilityManager = ({
    entityType, // 'project', 'activity', 'resource'
    entityId,
    currentVisibility = 'public',
    currentACL = { view: [], edit: [], delete: [] },
    currentUser,
    onVisibilityChange,
    onACLChange,
    disabled = false,
    showACLControls = true,
    className = ''
}) => {
    const [visibility, setVisibility] = useState(currentVisibility);
    const [acl, setACL] = useState(currentACL);
    const [loading, setLoading] = useState(false);
    const [newUserEmail, setNewUserEmail] = useState('');
    const [selectedUser, setSelectedUser] = useState(null);

    // Define who can manage visibility/ACL for each entity type
    const getPermissionRoles = () => {
        const roleMap = {
            project: ['admin', 'Project Owner', 'editor'], // Admin, Project Owner, Editors
            activity: ['admin', 'coordinator', 'editor'], // Admin, Coordinator, Editors  
            resource: ['admin', 'provider', 'editor'] // Admin, Provider, Editors
        };
        return roleMap[entityType] || ['admin'];
    };

    // Check if current user can manage this entity
    const canManage = () => {
        if (!currentUser) return false;

        const allowedRoles = getPermissionRoles();

        // Admin can always manage
        if (currentUser.role === 'admin') return true;

        // Check entity-specific roles
        // This would need to be enhanced based on your ACL system
        return allowedRoles.some(role =>
            currentUser.role === role ||
            currentUser.entityRoles?.[entityType]?.includes(role)
        );
    };

    useEffect(() => {
        setVisibility(currentVisibility);
        setACL(currentACL);
    }, [currentVisibility, currentACL]);

    const handleVisibilityChange = async (newVisibility) => {
        if (!canManage() || disabled) return;

        setLoading(true);
        try {
            if (onVisibilityChange) {
                await onVisibilityChange(newVisibility);
            }
            setVisibility(newVisibility);
        } catch (error) {
            console.error('Error updating visibility:', error);
            alert(t('errUpdateVisibility'));
        } finally {
            setLoading(false);
        }
    };

    const handleAddUserToACL = async (aclType, email) => {
        if (!canManage() || disabled || !email) return;

        setLoading(true);
        try {
            const updatedACL = {
                ...acl,
                [aclType]: [...(acl[aclType] || []), email.toLowerCase()]
            };

            if (onACLChange) {
                await onACLChange(updatedACL);
            }
            setACL(updatedACL);
            setNewUserEmail('');
            setSelectedUser(null);
        } catch (error) {
            console.error('Error updating ACL:', error);
            alert(t('errUpdateAcl'));
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveUserFromACL = async (aclType, email) => {
        if (!canManage() || disabled) return;

        setLoading(true);
        try {
            const updatedACL = {
                ...acl,
                [aclType]: (acl[aclType] || []).filter(e => e.toLowerCase() !== email.toLowerCase())
            };

            if (onACLChange) {
                await onACLChange(updatedACL);
            }
            setACL(updatedACL);
        } catch (error) {
            console.error('Error updating ACL:', error);
            alert(t('errUpdateAcl'));
        } finally {
            setLoading(false);
        }
    };

    const getVisibilityIcon = (vis) => {
        switch (vis) {
            case 'public': return '🌐';
            case 'private': return '🔒';
            case 'hidden': return '👁️‍🗨️';
            default: return '🌐';
        }
    };

    const getVisibilityHelp = (vis) => {
        switch (vis) {
            case 'public': return t('visibleToEveryone');
            case 'private': return t('visibleToAuthorizedUsers');
            case 'hidden': return t('visibleToOwnerAndAdminOnly');
            default: return '';
        }
    };

    if (!canManage()) {
        return (
            <div className={`${styles.readOnly} ${className}`}>
                <div className={styles.visibilityDisplay}>
                    <span className={styles.visibilityBadge}>
                        {getVisibilityIcon(visibility)} {t(visibility)}
                    </span>
                    <span className={styles.helpText}>
                        {getVisibilityHelp(visibility)}
                    </span>
                </div>
            </div>
        );
    }

    return (
        <div className={`${styles.visibilityManager} ${className}`}>
            <div className={styles.section}>
                <h4 className={styles.sectionTitle}>
                    {t('visibilitySettings')}
                </h4>

                <div className={styles.visibilityControls}>
                    <select
                        value={visibility}
                        onChange={(e) => handleVisibilityChange(e.target.value)}
                        disabled={loading || disabled}
                        className={styles.visibilitySelect}
                    >
                        <option value="public">
                            🌐 {t('public')} - {t('visibleToEveryone')}
                        </option>
                        <option value="private">
                            🔒 {t('private')} - {t('visibleToAuthorizedUsers')}
                        </option>
                        <option value="hidden">
                            👁️‍🗨️ {t('hidden')} - {t('visibleToOwnerAndAdminOnly')}
                        </option>
                    </select>
                </div>

                <div className={styles.helpText}>
                    {getVisibilityHelp(visibility)}
                </div>
            </div>

            {showACLControls && (visibility === 'private' || visibility === 'hidden') && (
                <div className={styles.section}>
                    <h4 className={styles.sectionTitle}>
                        {t('accessControl')}
                    </h4>

                    {/* Viewers */}
                    <div className={styles.aclSection}>
                        <h5 className={styles.aclTitle}>
                            {t('viewers')} ({(acl.view || []).length})
                        </h5>

                        <div className={styles.userList}>
                            {(acl.view || []).map((email) => (
                                <div key={email} className={styles.userItem}>
                                    <span className={styles.userEmail}>{email}</span>
                                    <button
                                        onClick={() => handleRemoveUserFromACL('view', email)}
                                        disabled={loading}
                                        className={styles.removeBtn}
                                        title={t('remove')}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className={styles.addUser}>
                            <UserInput
                                inputName={`add-viewer-${entityType}-${entityId}`}
                                placeholder={t('emailOrPickUser')}
                                preferNameOnly={false}
                                onValueChange={(val) => setNewUserEmail(val || '')}
                                onUserReady={(user) => {
                                    setSelectedUser(user);
                                    if (user?.email) setNewUserEmail(user.email);
                                }}
                            />
                            <button
                                onClick={() => handleAddUserToACL('view', selectedUser?.email || newUserEmail)}
                                disabled={loading || !newUserEmail}
                                className={styles.addBtn}
                            >
                                {t('add')}
                            </button>
                        </div>
                    </div>

                    {/* Editors */}
                    <div className={styles.aclSection}>
                        <h5 className={styles.aclTitle}>
                            {t('editors')} ({(acl.edit || []).length})
                        </h5>

                        <div className={styles.userList}>
                            {(acl.edit || []).map((email) => (
                                <div key={email} className={styles.userItem}>
                                    <span className={styles.userEmail}>{email}</span>
                                    <button
                                        onClick={() => handleRemoveUserFromACL('edit', email)}
                                        disabled={loading}
                                        className={styles.removeBtn}
                                        title={t('remove')}
                                    >
                                        ✕
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className={styles.addUser}>
                            <UserInput
                                inputName={`add-editor-${entityType}-${entityId}`}
                                placeholder={t('emailOrPickUser')}
                                preferNameOnly={false}
                                onValueChange={(val) => setNewUserEmail(val || '')}
                                onUserReady={(user) => {
                                    setSelectedUser(user);
                                    if (user?.email) setNewUserEmail(user.email);
                                }}
                            />
                            <button
                                onClick={() => handleAddUserToACL('edit', selectedUser?.email || newUserEmail)}
                                disabled={loading || !newUserEmail}
                                className={styles.addBtn}
                            >
                                {t('add')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {loading && (
                <div className={styles.loading}>
                    {t('loading')}
                </div>
            )}
        </div>
    );
};

export default VisibilityManager;