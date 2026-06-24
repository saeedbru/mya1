import React, { useState, useEffect } from "react";
import AddMaterial from "../../pages/materials/AddMaterial.js"; // add import
import AddUser from "../../pages/users/AddUser.js";
import UserInput from "../../pages/users/userInput.js";
import Styles from "./LaborTable.module.css";
import { displayName } from "../../components/common/UserAvatar.jsx";

function LaborTable({
  labor = [],
  material = [],
  clientName,
  showLabor = true,
  showMaterials = true,
  showTools = true,
  activityId, // needed for saving/deleting labor rows and creating posts
}) {
  const [toolsData, settoolsData] = useState([]);
  const [toolRows, setToolRows] = useState([]);
  const [showAddTool, setShowAddTool] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [askEmail, setAskEmail] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [materialsData, setMaterialsData] = useState([]);
  const [showAddMaterial, setShowAddMaterial] = useState(false); // new state
  const [usersData, setUsersData] = useState([]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [laborRows, setLaborRows] = useState(
    labor.length > 0
      ? labor
      : [
          {
            description: "",
            quantity: 0,
            unit: "",
            unitPrice: 0,
            user: null, // change: instead of userEmail
            role: "",
            isNew: false, // to identify new row
          },
        ]
  );
  const [materialRows, setMaterialRows] = useState(
    material.length > 0
      ? material
      : [
          {
            description: "",
            quantity: 0,
            unit: "",
            unitPrice: 0,
            productLink: "",
          },
        ]
  );

  const handleUserNameChange = (e) => {
    const value = e.target.value;
    setNewUserName(value);
    setAskEmail(false);
    setNewUserEmail("");
    if (value.length > 0) {
      setSuggestions(
        usersData.filter(
          (u) =>
            (u.username &&
              u.username.toLowerCase().includes(value.toLowerCase())) ||
            (u.email && u.email.toLowerCase().includes(value.toLowerCase()))
        )
      );
    } else {
      setSuggestions([]);
    }
  };

  const handleSuggestionClick = (name) => {
    setNewUserName(name);
    setSuggestions([]);
    setAskEmail(false);
    setNewUserEmail("");
  };

  function AddTool({ onClose, onAddTool, usersData }) {
    const [tool, setTool] = useState({
      toolname: "",
      seller: "",
      producer: "",
      owner: "",
    });

    const handleChange = (e) => {
      const { name, value } = e.target;
      setTool((prev) => ({
        ...prev,
        [name]: value,
      }));
    };

    const handleSubmit = async (e) => {
      e.preventDefault();
      // Send new tool to server
      const res = await fetch(`${getAPIBaseURL()}/public/tools`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tool),
      });
      if (res.ok) {
        onAddTool(tool);
        onClose();
      } else {
        alert("Error adding tool");
      }
    };

    return (
      <form onSubmit={handleSubmit}>
        <div>
          <label>Tool name:</label>
          <input
            name="toolname"
            value={tool.toolname}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label>Seller name:</label>
          <input
            name="seller"
            value={tool.seller}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label>Producer name:</label>
          <input
            name="producer"
            value={tool.producer}
            onChange={handleChange}
            required
          />
        </div>
        <div>
          <label>Owner name:</label>
          <input
            name="owner"
            value={tool.owner}
            onChange={handleChange}
            required
          />
        </div>
        <button type="submit">Add</button>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </form>
    );
  }

  const handleAddTool = (newTool) => {
    settoolsData((prev) => [...prev, newTool]);
  };

  const handleAddLaborRow = () => {
    setLaborRows([
      ...laborRows,
      {
        description: "",
        quantity: 0,
        unit: "",
        unitPrice: 0,
        user: null,
        role: "",
        isNew: true, // this row is new
      },
    ]);
  };

  // When a user is selected, set the user value in the new row
  const handleUserReady = (user, idx) => {
    const updatedRows = [...laborRows];
    updatedRows[idx].user = user;
    updatedRows[idx].isNew = false;
    setLaborRows(updatedRows);
    // Ensure global users list contains this user for later lookups
    setUsersData((prev) => {
      if (!Array.isArray(prev)) return [user];
      return prev.some((u) => u.id === user.id || u.email === user.email)
        ? prev
        : [...prev, user];
    });
  };

  const addLaborRowWithUser = () => {
    setLaborRows([
      ...laborRows,
      {
        description: "",
        quantity: 0,
        unit: "",
        unitPrice: 0,
        userEmail: newUserEmail, // If empty, the user name column will be empty
        role: "",
      },
    ]);
    setNewUserEmail("");
  };

  const getUserName = (userId) => {
    const user = usersData.find((u) => u.id === userId);
    return user ? displayName(user) : "Unknown";
  };

  // Convert materialsData to material table rows
  // ...existing code...
  // ...existing code...
  // ...existing code...
  // ...existing code...
  const getMaterialRows = () => {
    let rows = [];
    if (Array.isArray(materialsData)) {
      materialsData.forEach((mat) => {
        if (mat && typeof mat === "object") {
          // Check for mat and its type
          rows.push({
            description: mat.description || "",
            quantity: Number(mat.quantity) || 0,
            unit: mat.unit || "",
            unitPrice: Number(mat.unitPrice) || 0,
            productLink: mat.productLink || "",
            vendor: getUserName(mat.seller),
            manufacturer: getUserName(mat.producer),
            materialname: mat.materialname || "",
            rowNumber: mat.rowNumber,
          });
        }
      });
    }
    return rows;
  };
  // ...existing code...
  // ...existing code...
  // ...existing code...

  const handleAddMaterial = (newMaterial) => {
    setMaterialsData((prev) => [...prev, newMaterial]);
    setShowAddMaterial(false); // Close popup after adding
  };

  const handleAddUser = () => {
    setShowAddUser(false);
    // If you need to update the user list, fetch here
    fetch(`${getAPIBaseURL()}/public/users`)
      .then((res) => res.json())
      .then((data) => setUsersData(data));
  };

  // Map incoming labor (from server) into table rows with a preserved client row at index 0
  useEffect(() => {
    // Always keep or create a client row at index 0
    setLaborRows((prev) => {
      const clientRow =
        prev && prev[0]
          ? prev[0]
          : {
              description: "",
              quantity: 1,
              unit: "",
              unitPrice: 0,
              user: null,
              role: "Client",
              isNew: false,
            };

      // Map server labor rows to ensure we attach a user object when possible
      const mapped = Array.isArray(labor)
        ? labor.map((lr) => {
            const foundUser = usersData.find(
              (u) => u.email === lr.userEmail || u.id === lr.user
            );
            return {
              ...lr,
              isNew: false,
              // If server stores user as id, convert to object when we can
              user: foundUser ? foundUser : lr.user || null,
            };
          })
        : [];

      return [clientRow, ...mapped];
    });
  }, [labor, usersData]);

  useEffect(() => {
    if (material.length > 0) setMaterialRows(material);
  }, [material]);

  useEffect(() => {
    setMaterialRows(getMaterialRows());
  }, [materialsData]);

  useEffect(() => {
    fetch(`${getAPIBaseURL()}/public/users`)
      .then((res) => res.json())
      .then((data) => {
        setUsersData(data);
        console.log("usersData:", data); // Check value
      });
  }, []);

  useEffect(() => {
    fetch(`${getAPIBaseURL()}/public/materials`)
      .then((res) => res.json())
      .then((data) => setMaterialsData(data));
    fetch(`${getAPIBaseURL()}/public/users`)
      .then((res) => res.json())
      .then((data) => setUsersData(data));
  }, []);

  const getToolRows = () => {
    let rows = [];
    if (Array.isArray(toolsData)) {
      toolsData.forEach((eq) => {
        if (eq && typeof eq === "object") {
          rows.push({
            description: eq.description || "",
            toolname: eq.toolname || "",
            quantity: Number(eq.quantity) || 0,
            unit: eq.unit || "",
            unitPrice: Number(eq.unitPrice) || 0,
            productLink: eq.productLink || "",
            vendor: getUserName(eq.seller),
            manufacturer: getUserName(eq.producer),
            owner: getUserName(eq.owner),
            rowNumber: eq.rowNumber,
          });
        }
      });
    }
    return rows;
  };

  useEffect(() => {
    fetch(`${getAPIBaseURL()}/public/tools`)
      .then((res) => res.json())
      .then((data) => settoolsData(data));
  }, []);

  useEffect(() => {
    setToolRows(getToolRows());
    // eslint-disable-next-line
  }, [toolsData, usersData]);

  const handleToolChange = (index, field, value) => {
    const updatedRows = [...toolRows];
    updatedRows[index][field] =
      field === "quantity" || field === "unitPrice" ? Number(value) : value;
    setToolRows(updatedRows);
  };

  const toolTotal = toolRows.reduce(
    (sum, row) => sum + row.quantity * row.unitPrice,
    0
  );

  // Functions specific to the labor table
  const handleLaborChange = (index, field, value) => {
    const updatedRows = [...laborRows];
    updatedRows[index][field] =
      field === "quantity" || field === "unitPrice" ? Number(value) : value;
    setLaborRows(updatedRows);
  };
  const addLaborRow = () => {
    setLaborRows([
      ...laborRows,
      { description: "", quantity: 0, unit: "", unitPrice: 0, userEmail: "" },
    ]);
  };
  const removeLaborRow = async (rowNumber) => {
    // If we have activityId and a persisted rowNumber, remove from backend too
    if (activityId && rowNumber) {
      try {
        const res = await fetch(
          `${getAPIBaseURL()}/activitys/${activityId}/labor/${rowNumber}`,
          {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
          }
        );
        if (!res.ok) throw new Error("Failed to delete labor row");
        // Optimistically update UI
        setLaborRows((prev) =>
          prev.filter((row) => row.rowNumber !== rowNumber)
        );
      } catch (err) {
        console.error(err);
        alert("Error deleting labor row");
      }
    } else {
      // Local-only removal for unsaved rows
      setLaborRows(laborRows.filter((row) => row.rowNumber !== rowNumber));
    }
  };
  const saveLaborRow = async (row) => {
    if (!activityId) {
      alert("Activity ID is missing; cannot save.");
      return;
    }
    if (!row || !row.user) {
      alert("Select a user first.");
      return;
    }
    try {
      const payload = {
        description: row.description || "",
        quantity: Number(row.quantity) || 0,
        unit: row.unit || "",
        unitPrice: Number(row.unitPrice) || 0,
        role: row.role || "",
        userEmail: row.user.email || "",
      };

      const res = await fetch(
        `${getAPIBaseURL()}/activitys/${activityId}/labor`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) throw new Error("Failed to save labor row");
      const data = await res.json();

      // Update rows with returned labor list if available
      if (Array.isArray(data.labor)) {
        setLaborRows((prev) => {
          // Keep first client row as-is
          const clientRow = prev[0] || {
            description: "",
            quantity: 1,
            unit: "",
            unitPrice: 0,
          };

          // Assume the new/updated row is the last in the returned array
          const lastRowNumber = data.labor.length
            ? data.labor[data.labor.length - 1].rowNumber
            : null;

          const mapped = data.labor.map((lr) => {
            const foundUser = usersData.find(
              (u) => u.email === lr.userEmail || u.id === lr.user
            );
            const attachUser = foundUser
              ? foundUser
              : lastRowNumber && lr.rowNumber === lastRowNumber
              ? row.user
              : null;
            return {
              ...lr,
              isNew: false,
              user: attachUser,
            };
          });

          return [clientRow, ...mapped];
        });
      } else {
        // Fallback: just mark the row as saved
        setLaborRows((prev) =>
          prev.map((r) =>
            r === row
              ? {
                  ...r,
                  isNew: false,
                  rowNumber: r.rowNumber || prev.length - 0,
                }
              : r
          )
        );
      }

      // Create a related post for the assigned user (optional if token exists)
      try {
        const token = localStorage.getItem("token");
        if (token) {
          const postBody = {
            activityId,
            description: `Labor added: ${
              displayName(row.user) || "user"
            } - Role: ${row.role || "-"}, Qty: ${row.quantity || 0} ${
              row.unit || ""
            }, UnitPrice: ${row.unitPrice || 0}`,
            assignedUserId: row.user.id,
            createdAt: new Date().toISOString(),
          };
          const postRes = await fetch(`${getAPIBaseURL()}/posts`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(postBody),
          });
          // Non-blocking: ignore failure for post creation
          if (!postRes.ok) {
            const msg = await postRes.text();
            console.warn("Post creation failed:", msg);
          }
        }
      } catch (postErr) {
        console.warn("Skipping post creation:", postErr);
      }

      alert("Labor row saved.");
    } catch (e) {
      console.error(e);
      alert("Error saving labor row");
    }
  };

  // Functions specific to the materials table
  const handleMaterialChange = (index, field, value) => {
    const updatedRows = [...materialRows];
    updatedRows[index][field] =
      field === "quantity" || field === "unitPrice" ? Number(value) : value;
    setMaterialRows(updatedRows);
  };
  const addMaterialRow = () => {
    setMaterialRows([
      ...materialRows,
      {
        description: "",
        quantity: 0,
        unit: "",
        unitPrice: 0,
        productLink: "",
        vendor: "فروشنده جدید",
        manufacturer: "تولیدکننده جدید",
        materialname: "",
        rowNumber: materialRows.length + 1,
      },
    ]);
  };
  const removeMaterialRow = async (rowNumber) => {
    setMaterialRows(materialRows.filter((row) => row.rowNumber !== rowNumber));
  };
  const saveMaterialRow = async (row) => {
    // Custom save operation
  };

  const laborTotal = laborRows.reduce(
    (sum, row) => sum + row.quantity * row.unitPrice,
    0
  );
  const materialTotal = materialRows.reduce(
    (sum, row) => sum + row.quantity * row.unitPrice,
    0
  );

  return (
    <div>
      {showLabor && (
        // Labor Table
        <div className={Styles.activity_table}>
          <h3>Required Labor Table</h3>
          <table className={Styles.labor_table}>
            <thead>
              <tr>
                <th>No.</th>
                <th>User Name</th>
                <th>Role</th>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Unit Price</th>
                <th>Total Price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {/* First row: client */}
              <tr>
                <td>1</td>
                <td>
                  <span>{clientName}</span>
                </td>
                <td>
                  <span>Client</span>
                </td>
                <td>
                  <input
                    type="number"
                    value={laborRows[0]?.quantity || 1}
                    onChange={(e) =>
                      handleLaborChange(0, "quantity", e.target.value)
                    }
                    min="0"
                  />
                </td>
                <td>
                  <input
                    value={laborRows[0]?.unit || ""}
                    onChange={(e) =>
                      handleLaborChange(0, "unit", e.target.value)
                    }
                  />
                </td>
                <td>
                  <input
                    type="number"
                    value={laborRows[0]?.unitPrice || 0}
                    onChange={(e) =>
                      handleLaborChange(0, "unitPrice", e.target.value)
                    }
                    min="0"
                  />
                </td>
                <td>
                  {(laborRows[0]?.quantity || 1) *
                    (laborRows[0]?.unitPrice || 0)}
                </td>
                <td></td>
              </tr>
              {/* Other rows */}
              {laborRows.slice(1).map((row, idx) => (
                <tr key={idx + 1}>
                  <td>{idx + 2}</td>
                  <td>
                    {row.isNew ? (
                      <UserInput
                        onUserReady={(user) => handleUserReady(user, idx + 1)}
                      />
                    ) : (
                      <span>
                        {(() => {
                          if (!row.user) return "Not selected";
                          // If user is an object use display name, otherwise resolve by id
                          if (typeof row.user === "object") {
                            return displayName(row.user) || "Not selected";
                          }
                          const name = getUserName(row.user);
                          return name || "Not selected";
                        })()}
                      </span>
                    )}
                  </td>
                  <td>
                    <input
                      type="text"
                      value={row.role || ""}
                      onChange={(e) =>
                        handleLaborChange(idx + 1, "role", e.target.value)
                      }
                      disabled={row.isNew}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={row.quantity}
                      onChange={(e) =>
                        handleLaborChange(idx + 1, "quantity", e.target.value)
                      }
                      min="0"
                      disabled={row.isNew}
                    />
                  </td>
                  <td>
                    <input
                      value={row.unit}
                      onChange={(e) =>
                        handleLaborChange(idx + 1, "unit", e.target.value)
                      }
                      disabled={row.isNew}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={row.unitPrice}
                      onChange={(e) =>
                        handleLaborChange(idx + 1, "unitPrice", e.target.value)
                      }
                      min="0"
                      disabled={row.isNew}
                    />
                  </td>
                  <td>{row.quantity * row.unitPrice}</td>
                  <td>
                    <button
                      onClick={() =>
                        row.rowNumber
                          ? removeLaborRow(row.rowNumber)
                          : setLaborRows(
                              laborRows.filter((_, i) => i !== idx + 1)
                            )
                      }
                      style={{
                        marginLeft: "5px",
                        background: "#e53935",
                        color: "#fff",
                      }}
                    >
                      Delete
                    </button>
                    <button
                      onClick={() => saveLaborRow(row)}
                      style={{ background: "#1976d2", color: "#fff" }}
                      disabled={row.isNew}
                    >
                      Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan="5">
                  <b>Total</b>
                </td>
                <td colSpan="2">
                  <b>{laborTotal}</b>
                </td>
              </tr>
            </tfoot>
          </table>
          <div style={{ marginTop: "10px" }}>
            <button onClick={handleAddLaborRow} style={{ marginRight: "10px" }}>
              افزودن ردیف
            </button>
          </div>
        </div>
      )}

      {showMaterials && (
        // Materials Table
        <div className={Styles.material_table}>
          <h3>Consumed Materials Table</h3>
          <table className={Styles.labor_table}>
            <thead>
              <tr>
                <th>No.</th>
                <th>Material Name</th>
                <th>Seller</th>
                <th>Producer</th>
                <th>Quantity</th>
                <th>Unit</th>
                <th>Unit Price</th>
                <th>Total Price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {materialRows.map((row, idx) => (
                <tr key={idx}>
                  <td>{row.rowNumber || idx + 1}</td>
                  <td>{row.materialname}</td>
                  <td>{row.vendor}</td>
                  <td>{row.manufacturer}</td>
                  <td>
                    <input
                      type="number"
                      value={row.quantity}
                      onChange={(e) =>
                        handleMaterialChange(idx, "quantity", e.target.value)
                      }
                      min="0"
                    />
                  </td>
                  <td>
                    <input
                      value={row.unit}
                      onChange={(e) =>
                        handleMaterialChange(idx, "unit", e.target.value)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={row.unitPrice}
                      onChange={(e) =>
                        handleMaterialChange(idx, "unitPrice", e.target.value)
                      }
                      min="0"
                    />
                  </td>
                  <td>{row.quantity * row.unitPrice}</td>
                  <td>{/* Delete and Save buttons */}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {showAddMaterial && (
            <div
              className={Styles.popup_overlay}
              onClick={() => setShowAddMaterial(false)}
            >
              <div
                className={Styles.popup_content}
                onClick={(e) => e.stopPropagation()}
              >
                <AddMaterial
                  onClose={() => setShowAddMaterial(false)}
                  onAddMaterial={handleAddMaterial}
                />
              </div>
            </div>
          )}
          {showAddUser && (
            <div
              className={Styles.popup_overlay}
              onClick={() => setShowAddUser(false)}
            >
              <div
                className={Styles.popup_content}
                onClick={(e) => e.stopPropagation()}
              >
                <AddUser onAddUser={handleAddUser} />
              </div>
            </div>
          )}
        </div>
      )}

      {showTools && (
        <div>
          {/* Tools and Equipment Table */}
          <div className={Styles.tool_table}>
            <h3>Tools and Equipment Table</h3>
            <table className={Styles.labor_table}>
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Tool Name</th>
                  <th>Seller</th>
                  <th>Producer</th>
                  <th>Owner</th>
                  <th>Quantity</th>
                  <th>Unit</th>
                  <th>Unit Price</th>
                  <th>Total Price</th>
                </tr>
              </thead>
              <tbody>
                {toolRows.map((row, idx) => (
                  <tr key={idx}>
                    <td>{row.rowNumber || idx + 1}</td>
                    <td>{row.toolname}</td>
                    <td>{row.vendor}</td>
                    <td>{row.manufacturer}</td>
                    <td>{row.owner}</td>
                    <td>
                      <input
                        type="number"
                        value={row.quantity}
                        onChange={(e) =>
                          handleToolChange(idx, "quantity", e.target.value)
                        }
                        min="0"
                      />
                    </td>
                    <td>
                      <input
                        value={row.unit}
                        onChange={(e) =>
                          handleToolChange(idx, "unit", e.target.value)
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        value={row.unitPrice}
                        onChange={(e) =>
                          handleToolChange(idx, "unitPrice", e.target.value)
                        }
                        min="0"
                      />
                    </td>
                    <td>{row.quantity * row.unitPrice}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan="7">
                    <b>Total</b>
                  </td>
                  <td colSpan="2">
                    <b>{toolTotal}</b>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default LaborTable;
