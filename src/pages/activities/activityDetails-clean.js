import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { apiFetch } from "../../utils/api";
import { getAPIBaseURL } from "../../utils/config";
import UserInput from "../../pages/users/userInput.js";
import styles from "./activityDetails.module.css";

function ActivityDetailsClean() {
  const { id } = useParams();
  const [activity, setActivity] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // States for adding new assignment
  const [newLaborRole, setNewLaborRole] = useState("");
  const [newLaborUser, setNewLaborUser] = useState("");
  const [newLaborSelectedUser, setNewLaborSelectedUser] = useState(null);
  const [addingLabor, setAddingLabor] = useState(false);
  const [addLaborResetKey, setAddLaborResetKey] = useState(0);

  // Load activity and users
  useEffect(() => {
    const loadData = async () => {
      try {
        // Load activity
        const token = localStorage.getItem('token');
        const activityResponse = await apiFetch(`/activitys/${id}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const activityData = await activityResponse.json();
        setActivity(activityData);

        // Load users
        const usersResponse = await apiFetch('/public/users');
        const usersData = await usersResponse.json();
        setAllUsers(usersData || []);
      } catch (error) {
        console.error("Error loading data:", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [id]);

  // Check if user can edit
  const viewerCanEditUsersList = () => {
    try {
      const meRaw = localStorage.getItem("user");
      const me = meRaw ? JSON.parse(meRaw) : null;
      if (!me) return false;
      const role = String(me.role || "").toLowerCase();
      
      console.log('🔍 Current user:', { id: me.id, role: me.role });
      console.log('🔍 Activity creatorId:', activity?.creatorId);
      console.log('🔍 Activity assignments:', activity?.assignments);
      
      // Allow admin OR activity creator OR coordinator to edit
      if (role === "admin") {
        console.log('🔍 User is admin - can edit');
        return true;
      }
      if (activity?.creatorId && String(activity.creatorId) === String(me.id)) {
        console.log('🔍 User is activity creator - can edit');
        return true;
      }
      
      // Check if user is coordinator
      const isCoordinator = (activity.assignments || []).some(a => 
        String(a.role || "").toLowerCase() === "coordinator" && 
        String(a.targetUserId) === String(me.id)
      );
      
      console.log('🔍 User is coordinator:', isCoordinator);
      return isCoordinator;
    } catch (_) {
      console.error('🔍 Error in viewerCanEditUsersList:', _);
      return false;
    }
  };

  // Add new assignment
  const handleAddLaborInline = async () => {
    console.log('🔍 handleAddLaborInline called');
    
    if (!newLaborRole.trim()) {
      console.log('🔍 No role provided');
      return;
    }

    let targetUserId = null;
    if (newLaborSelectedUser?.id) {
      targetUserId = newLaborSelectedUser.id;
    } else if (newLaborUser) {
      const matchedUser = (allUsers || []).find(
        (u) => String(u.name || u.username || u.email) === String(newLaborUser)
      );
      targetUserId = matchedUser?.id;
    }

    if (!targetUserId) {
      alert("کاربر پیدا نشد. لطفاً از لیست انتخاب کنید.");
      return;
    }

    console.log('🔍 Adding assignment:', { role: newLaborRole, targetUserId });

    setAddingLabor(true);
    try {
      const token = localStorage.getItem('token');
      const apiUrl = `/activitys/${id}/assignments`;
      
      console.log('🔍 API URL:', apiUrl);
      console.log('🔍 Token exists:', !!token);
      
      const response = await fetch(`${getAPIBaseURL()}${apiUrl}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          role: newLaborRole.trim(),
          targetUserId: targetUserId,
          masking: "pending",
        }),
      }).catch(err => {
        console.error('🔍 Fetch Error:', err);
        throw err;
      });

      console.log('🔍 API Response Status:', response.status);
      console.log('🔍 API Response OK:', response.ok);
      console.log('🔍 API Response Headers:', response.headers);

      if (response.ok) {
        const responseData = await response.json();
        console.log('🔍 API Response Data:', responseData);
        
        alert("نقش با موفقیت اضافه شد!");
        setNewLaborRole("");
        setNewLaborUser("");
        setNewLaborSelectedUser(null);
        setAddLaborResetKey((k) => k + 1);
        
        // Reload activity
        const reloadResponse = await apiFetch(`/activitys/${id}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await reloadResponse.json();
        setActivity(data);
      } else {
        const error = await response.json();
        console.error('🔍 API Error Response:', error);
        alert(error.error || "خطا در اضافه کردن نقش");
      }
    } catch (error) {
      console.error('🔍 Network Error:', error);
      alert("خطا در اضافه کردن نقش");
    } finally {
      setAddingLabor(false);
    }
  };

  if (loading) {
    return <div>در حال بارگذاری...</div>;
  }

  if (!activity) {
    return <div>فعالیتی پیدا نشد</div>;
  }

  const assignments = activity.assignments || [];
  const nonCoordinatorAssignments = assignments.filter((a) => {
    const role = String(a?.role || "").toLowerCase();
    return role !== "coordinator" && role !== "creator";
  });

  return (
    <div style={{ padding: "20px" }}>
      <h2>جزئیات فعالیت</h2>
      <p><strong>نام فعالیت:</strong> {activity.activityname}</p>
      
      {/* Test Button */}
      <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#f0f0f0", borderRadius: "5px" }}>
        <h4>تست مستقیم API:</h4>
        <button
          onClick={() => {
            console.log('🧪 Testing direct API call...');
            console.log('🧪 Token:', localStorage.getItem('token'));
            console.log('🧪 Base URL:', getAPIBaseURL());
            
            // First test health endpoint
            fetch('http://localhost:5000/health')
              .then(res => {
                console.log('✅ Health status:', res.status);
                console.log('✅ Health ok:', res.ok);
                return res.text();
              })
              .then(data => console.log('✅ Health data:', data))
              .catch(err => console.error('❌ Health Error:', err))
              .finally(() => {
                // Then test assignments endpoint
                fetch('http://localhost:5000/activitys/ec040b2e-1e96-4d63-8560-ad815d962705/assignments', {
                  method: 'POST',
                  headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ` + localStorage.getItem('token')
                  },
                  body: JSON.stringify({
                    role: 'test',
                    targetUserId: 'f3973aaa-6663-4ead-92d1-aded3dd33b49',
                    masking: 'pending'
                  })
                })
                .then(res => {
                  console.log('✅ Response status:', res.status);
                  console.log('✅ Response ok:', res.ok);
                  return res.json();
                })
                .then(data => console.log('✅ Response data:', data))
                .catch(err => console.error('❌ Error:', err));
              });
          }}
          style={{
            padding: "10px 20px",
            backgroundColor: "#007bff",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer"
          }}
        >
          تست مستقیم API (Console رو چک کنید)
        </button>
      </div>

      <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#ff5722", borderRadius: "5px" }}>
              <h4>🔥 تست با URL جدید:</h4>
              <button
                onClick={() => {
                  console.log('🔥 Testing with new URL...');
                  const timestamp = Date.now();
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', `http://localhost:5000/activitys/test-id/assignments?t=${timestamp}`);
                  xhr.setRequestHeader('Content-Type', 'application/json');
                  xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('token'));

                  xhr.onload = function() {
                    console.log('🔥 New URL Status:', xhr.status);
                    console.log('🔥 New URL Response:', xhr.responseText);
                  };

                  xhr.onerror = function() {
                    console.error('🔥 New URL Error:', xhr.statusText);
                  };

                  xhr.send(JSON.stringify({
                    role: 'test',
                    targetUserId: 'test-user',
                    masking: 'pending'
                  }));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#ff5722",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🔥 تست با URL جدید
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#2196f3", borderRadius: "5px" }}>
              <h4>🔵 تست مستقیم POST:</h4>
              <button
                onClick={() => {
                  console.log('🔵 Direct POST test...');
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', 'http://localhost:5000/activitys/test-id/assignments');
                  xhr.setRequestHeader('Content-Type', 'application/json');
                  xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('token'));

                  xhr.onload = function() {
                    console.log('🔵 XHR Status:', xhr.status);
                    console.log('🔵 XHR Response:', xhr.responseText);
                  };

                  xhr.onerror = function() {
                    console.error('🔵 XHR Error:', xhr.statusText);
                  };

                  xhr.send(JSON.stringify({
                    role: 'test',
                    targetUserId: 'test-user',
                    masking: 'pending'
                  }));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#2196f3",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🔵 تست مستقیم POST
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#9c27b0", borderRadius: "5px" }}>
              <h4>🟣 تست با Auth:</h4>
              <button
                onClick={() => {
                  console.log('🟣 Testing with auth...');
                  
                  // Test with authentication
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', 'http://localhost:5000/activitys/test-id/assignments');
                  xhr.setRequestHeader('Content-Type', 'application/json');
                  xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('token'));
                  
                  xhr.onload = function() {
                    console.log('🟣 Auth Status:', xhr.status);
                    console.log('🟣 Auth Response:', xhr.responseText);
                  };
                  
                  xhr.onerror = function() {
                    console.error('🟣 Auth Error:', xhr.statusText);
                  };
                  
                  xhr.send(JSON.stringify({
                    role: 'test',
                    targetUserId: 'test-user',
                    masking: 'pending'
                  }));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#9c27b0",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🟣 تست با Auth
              </button>
            </div>

      <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#795548", borderRadius: "5px" }}>
              <h4>🧪 تست نهایی:</h4>
              <button
                onClick={() => {
                  console.log('🧪 Final test...');
                  fetch('http://localhost:5000/activitys/test-id/assignments', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Authorization': 'Bearer ' + localStorage.getItem('token')
                    },
                    body: JSON.stringify({
                      role: 'test',
                      targetUserId: 'test-user',
                      masking: 'pending'
                    })
                  })
                  .then(res => {
                    console.log('🧪 Final Status:', res.status);
                    console.log('🧪 Final OK:', res.ok);
                    return res.text();
                  })
                  .then(data => {
                    console.log('🧪 Final Response:', data);
                  })
                  .catch(err => {
                    console.error('🧪 Final Error:', err);
                  });
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#795548",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🧪 تست نهایی
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#e91e63", borderRadius: "5px" }}>
              <h4>🚨 تست ساده:</h4>
              <button
                onClick={() => {
                  console.log('🚨 Simple test...');
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', 'http://localhost:5000/activitys/test-id/assignments');
                  xhr.setRequestHeader('Content-Type', 'application/json');
                  xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('token'));

                  xhr.onload = function() {
                    console.log('🚨 Simple Status:', xhr.status);
                    console.log('🚨 Simple Response:', xhr.responseText);
                  };

                  xhr.onerror = function() {
                    console.error('🚨 Simple Error:', xhr.statusText);
                  };

                  xhr.send(JSON.stringify({
                    role: 'test',
                    targetUserId: 'test-user',
                    masking: 'pending'
                  }));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#e91e63",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🚨 تست ساده
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#ff5722", borderRadius: "5px" }}>
              <h4>🔥 تست مستقیم assignmentsRouter:</h4>
              <button
                onClick={() => {
                  console.log('🔥 Testing assignmentsRouter directly...');
                  
                  // Test assignmentsRouter directly
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', 'http://localhost:5000/activitys/test-id/assignments');
                  xhr.setRequestHeader('Content-Type', 'application/json');
                  
                  xhr.onload = function() {
                    console.log('🔥 Direct Status:', xhr.status);
                    console.log('🔥 Direct Response:', xhr.responseText);
                  };
                  
                  xhr.onerror = function() {
                    console.error('🔥 Direct Error:', xhr.statusText);
                  };
                  
                  xhr.send(JSON.stringify({
                    role: 'test',
                    targetUserId: 'test-user',
                    masking: 'pending'
                  }));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#ff5722",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🔥 تست مستقیم assignmentsRouter
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#009688", borderRadius: "5px" }}>
              <h4>🟢 تست POST واقعی:</h4>
              <button
                onClick={() => {
                  console.log('🟢 Testing real POST...');
                  
                  // Test with actual POST endpoint that exists
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', 'http://localhost:5000/inbox/test-id/update');
                  xhr.setRequestHeader('Content-Type', 'application/json');
                  xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('token'));
                  
                  xhr.onload = function() {
                    console.log('🟢 Real POST Status:', xhr.status);
                    console.log('🟢 Real POST Response:', xhr.responseText);
                  };
                  
                  xhr.onerror = function() {
                    console.error('🟢 Real POST Error:', xhr.statusText);
                  };
                  
                  xhr.send(JSON.stringify({
                    masking: 'pending'
                  }));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#009688",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🟢 تست POST واقعی
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#3f51b5", borderRadius: "5px" }}>
              <h4>🔵 تست ساده POST:</h4>
              <button
                onClick={() => {
                  console.log('🔵 Testing simple POST...');
                  
                  // Test with simplest possible request
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', 'http://localhost:5000/health');
                  xhr.setRequestHeader('Content-Type', 'text/plain');
                  
                  xhr.onload = function() {
                    console.log('🔵 Simple POST Status:', xhr.status);
                    console.log('🔵 Simple POST Response:', xhr.responseText);
                  };
                  
                  xhr.onerror = function() {
                    console.error('🔵 Simple POST Error:', xhr.statusText);
                  };
                  
                  xhr.send('test');
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#3f51b5",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🔵 تست POST به health
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#e91e63", borderRadius: "5px" }}>
              <h4>🚨 تست Network:</h4>
              <button
                onClick={() => {
                  console.log('🚨 Testing network...');
                  
                  // Test with XMLHttpRequest (older API)
                  const xhr = new XMLHttpRequest();
                  xhr.open('POST', 'http://localhost:5000/activitys/ec040b2e-1e96-4d63-8560-ad815d962705/assignments');
                  xhr.setRequestHeader('Content-Type', 'application/json');
                  xhr.setRequestHeader('Authorization', 'Bearer ' + localStorage.getItem('token'));
                  
                  xhr.onload = function() {
                    console.log('🚨 XHR Status:', xhr.status);
                    console.log('🚨 XHR Response:', xhr.responseText);
                  };
                  
                  xhr.onerror = function() {
                    console.error('🚨 XHR Error:', xhr.statusText);
                  };
                  
                  xhr.send(JSON.stringify({
                    role: 'test',
                    targetUserId: 'f3973aaa-6663-4ead-92d1-aded3dd33b49',
                    masking: 'pending'
                  }));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#e91e63",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🚨 تست XMLHTTPRequest
              </button>
            </div>

      <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#4caf50", borderRadius: "5px" }}>
              <h4>✅ تست با getAPIBaseURL:</h4>
              <button
                onClick={() => {
                  console.log('✅ Testing with getAPIBaseURL...');
                  const apiUrl = `${getAPIBaseURL()}/activitys/test-id/assignments`;
                  console.log('✅ API URL:', apiUrl);
                  
                  fetch(apiUrl, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'Authorization': 'Bearer ' + localStorage.getItem('token')
                    },
                    body: JSON.stringify({
                      role: 'test',
                      targetUserId: 'test-user',
                      masking: 'pending'
                    })
                  })
                  .then(res => {
                    console.log('✅ API Status:', res.status);
                    console.log('✅ API OK:', res.ok);
                    return res.text();
                  })
                  .then(data => {
                    console.log('✅ API Response:', data);
                  })
                  .catch(err => {
                    console.error('✅ API Error:', err);
                  });
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#4caf50",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                ✅ تست با getAPIBaseURL
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#795548", borderRadius: "5px" }}>
              <h4>🌐 تست CORS:</h4>
              <button
                onClick={() => {
                  console.log('🌐 Testing CORS...');
                  
                  // Test with different CORS settings
                  fetch('http://localhost:5000/activitys/ec040b2e-1e96-4d63-8560-ad815d962705/assignments', {
                    method: 'POST',
                    mode: 'no-cors', // Try no-cors mode
                    headers: {
                      'Content-Type': 'text/plain', // Try plain text
                      'Authorization': 'Bearer ' + localStorage.getItem('token')
                    },
                    body: 'test' // Simple body
                  })
                  .then(res => {
                    console.log('🌐 CORS Response:', res);
                    console.log('🌐 CORS Status:', res.status);
                    console.log('🌐 CORS OK:', res.ok);
                    return res.text();
                  })
                  .then(data => {
                    console.log('🌐 CORS Data:', data);
                  })
                  .catch(err => {
                    console.error('🌐 CORS Error:', err);
                  });
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#795548",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🌐 تست CORS (no-cors)
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#ff9800", borderRadius: "5px" }}>
              <h4>🧪 تست Test Endpoint:</h4>
              <button
                onClick={() => {
                  console.log('🧪 Testing test endpoint...');
                  
                  fetch('http://localhost:5000/test-assignments')
                    .then(res => res.json())
                    .then(data => console.log('🧪 Test result:', data))
                    .catch(err => console.error('🧪 Test error:', err));
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#ff9800",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🧪 تست Test Endpoint
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#673ab7", borderRadius: "5px" }}>
              <h4>🔍 تست مستقیم Route:</h4>
              <button
                onClick={() => {
                  console.log('🔍 Testing direct route...');
                  
                  fetch('http://localhost:5000/activitys/test-id/assignments', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      role: 'test',
                      targetUserId: 'test-user',
                      masking: 'pending'
                    })
                  })
                  .then(res => {
                    console.log('🔍 Direct test Response:', res);
                    console.log('🔍 Direct test Status:', res.status);
                    console.log('🔍 Direct test OK:', res.ok);
                    return res.text();
                  })
                  .then(data => {
                    console.log('🔍 Direct test Data:', data);
                  })
                  .catch(err => {
                    console.error('🔍 Direct test Error:', err);
                  });
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#607d8b",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🔍 تست مستقیم Route
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#f44336", borderRadius: "5px" }}>
              <h4>⚡ تست GET (ساده):</h4>
              <button
                onClick={() => {
                  console.log('⚡ Testing GET...');
                  
                  fetch('http://localhost:5000/activitys/ec040b2e-1e96-4d63-8560-ad815d962705')
                    .then(response => {
                      console.log('⚡ GET Response:', response);
                      console.log('⚡ GET Status:', response.status);
                      console.log('⚡ GET OK:', response.ok);
                      return response.json();
                    })
                    .then(data => {
                      console.log('⚡ GET Data:', data);
                    })
                    .catch(error => {
                      console.error('⚡ GET Error:', error);
                      console.error('⚡ GET Error name:', error.name);
                      console.error('⚡ GET Error message:', error.message);
                    });
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#f44336",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                ⚡ تست GET ساده
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#9c27b0", borderRadius: "5px" }}>
              <h4>🔮 تست ساده POST (بدون auth):</h4>
              <button
                onClick={() => {
                  console.log('🔮 Testing simple POST...');
                  
                  fetch('http://localhost:5000/activitys/ec040b2e-1e96-4d63-8560-ad815d962705/assignments', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      role: 'test',
                      targetUserId: 'test-user',
                      masking: 'pending'
                    })
                  })
                  .then(response => {
                    console.log('🔮 Response received:', response);
                    console.log('🔮 Status:', response.status);
                    console.log('🔮 OK:', response.ok);
                    return response.text();
                  })
                  .then(data => {
                    console.log('🔮 Data:', data);
                  })
                  .catch(error => {
                    console.error('🔮 Error:', error);
                    console.error('🔮 Error name:', error.name);
                    console.error('🔮 Error message:', error.message);
                  });
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#9c27b0",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🔮 تست POST بدون Auth
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#ff9800", borderRadius: "5px" }}>
              <h4>🔥 تست Health Check:</h4>
              <button
                onClick={() => {
                  console.log('🔥 Testing health...');
                  fetch('http://localhost:5000/health')
                    .then(res => {
                      console.log('✅ Health Response:', res);
                      console.log('✅ Health Status:', res.status);
                      console.log('✅ Health OK:', res.ok);
                      return res.json();
                    })
                    .then(data => console.log('✅ Health Data:', data))
                    .catch(error => {
                      console.error('❌ Health Error:', error);
                      console.error('❌ Health Error name:', error.name);
                      console.error('❌ Health Error message:', error.message);
                    });
                }}
                style={{
                  padding: "15px 25px",
                  backgroundColor: "#ff9800",
                  color: "white",
                  border: "none",
                  borderRadius: "4px",
                  cursor: "pointer",
                  fontSize: "16px",
                  fontWeight: "bold"
                }}
              >
                🔥 تست Health Check
              </button>
            </div>

            <div style={{ marginTop: "20px", padding: "10px", backgroundColor: "#ffeb3b", borderRadius: "5px" }}>
        <h4>🧪 تست ساده POST:</h4>
        <button
          onClick={() => {
            console.log('🚀 Simple POST test...');
            const token = localStorage.getItem('token');
            console.log('🚀 Token exists:', !!token);
            console.log('🚀 Token length:', token?.length);
            
            const url = 'http://localhost:5000/activitys/ec040b2e-1e96-4d63-8560-ad815d962705/assignments';
            console.log('🚀 URL:', url);
            
            const bodyData = {
              role: 'developer',
              targetUserId: 'f3973aaa-6663-4ead-92d1-aded3dd33b49',
              masking: 'pending'
            };
            console.log('🚀 Body:', JSON.stringify(bodyData));
            
            const headers = {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            };
            console.log('🚀 Headers:', headers);
            
            fetch(url, {
              method: 'POST',
              mode: 'cors',
              headers: headers,
              body: JSON.stringify(bodyData)
            })
            .then(response => {
              console.log('🎯 Response received:', response);
              console.log('🎯 Status:', response.status);
              console.log('🎯 OK:', response.ok);
              console.log('🎯 Headers:', response.headers);
              return response.json();
            })
            .then(data => {
              console.log('🎯 Data:', data);
              if (data.success) {
                alert('✅ نقش با موفقیت اضافه شد!');
                // Reload activity
                window.location.reload();
              } else {
                alert('❌ خطا: ' + (data.error || 'Unknown error'));
              }
            })
            .catch(error => {
              console.error('🎯 Error:', error);
              console.error('🎯 Error name:', error.name);
              console.error('🎯 Error message:', error.message);
              alert('❌ خطا در ارتباط با سرور: ' + error.message);
            });
          }}
          style={{
            padding: "15px 25px",
            backgroundColor: "#4CAF50",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "16px",
            fontWeight: "bold"
          }}
        >
          🚀 تست اضافه کردن نقش (Developer)
        </button>
      </div>

      {/* User List Table */}
      <div style={{ marginTop: "30px" }}>
        <h3>کاربران فعالیت</h3>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ backgroundColor: "#f5f5f5" }}>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>#</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>کاربر</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>نقش</th>
              <th style={{ padding: "10px", border: "1px solid #ddd" }}>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {nonCoordinatorAssignments.map((assignment, index) => (
              <tr key={index}>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  {index + 1}
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  {assignment.targetUserId}
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  {assignment.role}
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  {/* Edit/Delete buttons could go here */}
                </td>
              </tr>
            ))}
            
            {/* Add new row */}
            {viewerCanEditUsersList() && (
              <tr>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  {nonCoordinatorAssignments.length + 1}
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  <UserInput
                    inputName={`no-autofill-labor-add`}
                    placeholder="نام کاربر"
                    preferNameOnly={true}
                    matchByNameOnly={true}
                    onUserReady={(u) => {
                      setNewLaborSelectedUser(u);
                      setNewLaborUser(u ? (u.name || u.username || u.email) : "");
                    }}
                    resetKey={addLaborResetKey}
                  />
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  <input
                    type="text"
                    value={newLaborRole}
                    onChange={(e) => setNewLaborRole(e.target.value)}
                    placeholder="نقش"
                    style={{ width: "100%", padding: "8px" }}
                  />
                </td>
                <td style={{ padding: "10px", border: "1px solid #ddd" }}>
                  <button
                    type="button"
                    onClick={handleAddLaborInline}
                    disabled={addingLabor || !newLaborRole || (!newLaborSelectedUser && !newLaborUser)}
                    style={{
                      padding: "8px 16px",
                      backgroundColor: addingLabor ? "#ccc" : "#28a745",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: addingLabor ? "not-allowed" : "pointer"
                    }}
                  >
                    {addingLabor ? "..." : "+"}
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ActivityDetailsClean;
