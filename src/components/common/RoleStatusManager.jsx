import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../utils/api';
import { PendingIcon, MaskedIcon, RejectedIcon } from '../icons/StatusIcons.jsx';
import styles from './RoleStatusManager.module.css';

export default function RoleStatusManager({ user, currentUser, legalUser, onStatusUpdate }) {
  const [updating, setUpdating] = useState(false);
  const [processingStatuses, setProcessingStatuses] = useState(new Set()); // Track which statuses are being processed
  const [messages, setMessages] = useState([]);

  // Load messages for the current user from inbox
  useEffect(() => {
    const loadMessages = async () => {
      if (!currentUser?.id) return;
      
      try {
        const res = await apiFetch(`/users/${currentUser.id}/inbox`);
        if (res.ok) {
          const data = await res.json();
          setMessages(Array.isArray(data) ? data : []); // Handle array directly
        }
      } catch (error) {
        console.error("[ERROR] Failed to load inbox messages:", error);
      }
    };
    
    loadMessages();
  }, [currentUser?.id]);

  const handleStatusChange = async (role, newStatus) => {
    if (updating) return;
    
    // Prevent duplicate requests for the same role status
    const statusKey = `${role}-${newStatus}`;
    if (processingStatuses.has(statusKey)) {
      return;
    }
    
    setUpdating(true);
    setProcessingStatuses(prev => new Set(prev).add(statusKey));
    
    try {
      const res = await apiFetch(`/users/${legalUser.id}/update-role-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          targetUserId: user.id,
          role: role,
          status: newStatus
        }),
      });
      
      if (res.ok) {
        onStatusUpdate && onStatusUpdate();
        
        // Send confirmation message to inbox with correct structure
        const statusText = newStatus === 'approved' ? 'تأیید شد' : 'رد شد';
        const confirmMessage = `نقش "${role}" در نهاد حقوقی "${legalUser.name || legalUser.username}" ${statusText}.`;
        
        await apiFetch(`/users/${currentUser.id}/inbox`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            type: "role_status_update",
            message: confirmMessage,
            masking: "public"
          }),
        });
      }
    } catch (error) {
      console.error("[ERROR] Failed to update role status:", error);
    } finally {
      setUpdating(false);
      // Clear processing status after a delay to prevent rapid resubmissions
      setTimeout(() => {
        setProcessingStatuses(prev => {
          const newSet = new Set(prev);
          newSet.delete(statusKey);
          return newSet;
        });
      }, 1000);
    }
  };

  // Check if current user can update status (only the user themselves)
  const canUpdateStatus = currentUser && currentUser.id === user.id;

  // Get roles from API for current user
  const [userRoles, setUserRoles] = useState([]);
  
  useEffect(() => {
    const loadUserRoles = async () => {
      if (!currentUser?.id) return;
      
      try {
        // Get all legal entities where current user is linked
        const res = await apiFetch('/users');
        if (res.ok) {
          const response = await res.json();
          
          // Extract users array from response
          const allUsers = response.items || response || [];
          const usersArray = Array.isArray(allUsers) ? allUsers : [];
          const legalEntities = usersArray.filter(u => u.type === 'legal');
                    
          // Find all roles assigned to current user
          const roles = [];
          legalEntities.forEach(legal => {
            if (Array.isArray(legal.linkedUsers)) {
              const userLinks = legal.linkedUsers.filter(link => 
                link.id === currentUser.id && link.status === 'pending'
              );
              userLinks.forEach(link => {
                roles.push({
                  role: link.role,
                  status: link.status,
                  legalEntity: legal.name || legal.username,
                  legalEntityId: legal.id
                });
              });
            }
          });
          
          setUserRoles(roles);
        }
      } catch (error) {
        console.error("[ERROR] Failed to load user roles:", error);
      }
    };
    
    loadUserRoles();
  }, [currentUser?.id]);
  
  if (userRoles.length === 0) return null;

  // Get role assignment messages with correct structure
  const roleMessages = messages.filter(msg => 
    msg.type === 'role_assignment' && 
    msg.toUserId === currentUser?.id
  );

  return (
    <div className={styles.roleStatusManager}>
      <h4>وضعیت نقش‌ها:</h4>
      
      {/* Show role assignment messages */}
      {roleMessages.length > 0 && (
        <div className={styles.messagesSection}>
          <h5>پیام‌های تخصیص نقش:</h5>
          {roleMessages.map(msg => (
            <div key={msg.id} className={styles.messageItem}>
              <div className={styles.messageText}>{msg.message}</div>
              <div className={styles.messageTime}>
                {new Date(msg.createdAt).toLocaleString('fa-IR')}
              </div>
            </div>
          ))}
        </div>
      )}
      
      {userRoles.map((roleObj, index) => {
        const role = roleObj.role;
        const status = roleObj.status;
        const legalEntity = roleObj.legalEntity;
        
        return (
          <div key={index} className={styles.roleItem}>
            <span className={styles.roleName}>{role}</span>
            <span className={styles.legalEntity}>{legalEntity}</span>
            
            {status === 'pending' && (
              <div className={styles.pendingActions}>
                <PendingIcon className={styles.statusIcon} title="در انتظار تأیید" />
                
                {canUpdateStatus && (
                  <div className={styles.actionButtons}>
                    <button
                      className={`${styles.btn} ${styles.approve}`}
                      onClick={() => handleStatusChange(role, 'approved')}
                      disabled={updating}
                    >
                      تأیید
                    </button>
                    <button
                      className={`${styles.btn} ${styles.reject}`}
                      onClick={() => handleStatusChange(role, 'rejected')}
                      disabled={updating}
                    >
                      رد
                    </button>
                  </div>
                )}
              </div>
            )}
            
            {status === 'approved' && (
              <div className={styles.approvedStatus}>
                <MaskedIcon className={styles.statusIcon} title="تأیید شده" />
                <span className={styles.statusText}>تأیید شده</span>
              </div>
            )}
            
            {status === 'rejected' && (
              <div className={styles.rejectedStatus}>
                <RejectedIcon className={styles.statusIcon} title="رد شده" />
                <span className={styles.statusText}>رد شده</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
