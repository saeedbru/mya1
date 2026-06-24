import React, { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { getAPIBaseURL } from "../../utils/config";

function AddUser({ onAddUser }) {
  const [userData, setUserData] = useState({
    id: uuidv4(),
    username: "",
    email: "",
    password: "",
    role: "user",
    permissions: {
      canRead: false,
      canDelete: false,
      canEdit: false,
    },
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setUserData((prevData) => {
      const updatedData = {
        ...prevData,
        [name]: value,
      };
      if (name === "role") {
        updatedData.permissions = {
          canRead: value === "Admin",
          canDelete: value === "Admin",
          canEdit: value === "Admin",
        };
      }
      return updatedData;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch(`${getAPIBaseURL()}/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(userData),
      });
      if (!response.ok) {
        throw new Error(`Server error: ${response.statusText}`);
      }
      const result = await response.json();
      if (response.ok) {
        setUserData({
          id: uuidv4(),
          username: "",
          email: "",
          password: "",
          role: "user",
        });
        setUserData({
          id: uuidv4(),
          username: "",
          email: "",
          password: "",
          role: "user",
          permissions: {
            canRead: false,
            canDelete: false,
            canEdit: false,
          },
        });
        onAddUser(); // Call function to update user list
      } else {
      }
    } catch (error) {
      alert("There was an error while adding the user.");
    }
  };

  return (
    <div className="add-user-container">
      <h2>Add New User</h2>
      <form className="add-user-form" onSubmit={handleSubmit}>
        <input
          type="text"
          name="username"
          value={userData.username}
          onChange={handleChange}
          placeholder="Username"
          required
        />
        <input
          type="email"
          name="email"
          value={userData.email}
          onChange={handleChange}
          placeholder="Email"
          required
        />
        <input
          type="password"
          name="password"
          value={userData.password}
          onChange={handleChange}
          placeholder="Password"
          required
        />
        <select name="role" value={userData.role} onChange={handleChange}>
          <option value="User">User</option>
          <option value="Admin">Admin</option>
        </select>
        <button className="button add" type="submit">
          Add User
        </button>
      </form>
    </div>
  );
}

export default AddUser;
