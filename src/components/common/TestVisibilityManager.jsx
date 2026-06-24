import React from 'react';
import VisibilityManager from '../common/VisibilityManager.jsx';

// Example usage of VisibilityManager component
function TestVisibilityManager() {
    const [visibility, setVisibility] = React.useState('public');
    const [acl, setACL] = React.useState({
        view: ['user1@example.com'],
        edit: ['user2@example.com'],
        delete: []
    });

    const currentUser = {
        id: '1',
        email: 'admin@example.com',
        role: 'admin'
    };

    const handleVisibilityChange = async (newVisibility) => {
        console.log('Updating visibility to:', newVisibility);
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1000));
        setVisibility(newVisibility);
    };

    const handleACLChange = async (newACL) => {
        console.log('Updating ACL to:', newACL);
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 1000));
        setACL(newACL);
    };

    return (
        <div style={{ padding: '20px', backgroundColor: '#1a1a1a', color: 'white' }}>
            <h2>Project Visibility Manager Test</h2>

            <VisibilityManager
                entityType="project"
                entityId="test-project-123"
                currentVisibility={visibility}
                currentACL={acl}
                currentUser={currentUser}
                onVisibilityChange={handleVisibilityChange}
                onACLChange={handleACLChange}
                showACLControls={true}
            />

            <h2>Resource Visibility Manager Test (Read-only)</h2>

            <VisibilityManager
                entityType="resource"
                entityId="test-resource-123"
                currentVisibility="private"
                currentACL={{ view: ['viewer@example.com'], edit: [], delete: [] }}
                currentUser={{ id: '2', email: 'user@example.com', role: 'user' }}
                showACLControls={true}
            />
        </div>
    );
}

export default TestVisibilityManager;