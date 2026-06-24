import React, { useState, useMemo } from "react";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import TableSortLabel from "@mui/material/TableSortLabel";
import { maskEmail, maskPhone, maskNationalId, maskAddress } from "../../utils/masking.js";
import { useNavigate } from "react-router-dom";

// Table for legal user's linked real users with masking policy
export default function LegalUserListTable({ users, canViewUnmasked }) {
  const [order, setOrder] = useState('asc');
  const [orderBy, setOrderBy] = useState('name');
  const navigate = useNavigate();

  const handleRequestSort = (property) => {
    const isAsc = orderBy === property && order === 'asc';
    setOrder(isAsc ? 'desc' : 'asc');
    setOrderBy(property);
  };

  const sortedUsers = useMemo(() => {
    const rows = Array.isArray(users) ? users : [];
    if (!orderBy) return rows;

    return rows.sort((a, b) => {
      let aValue = a[orderBy];
      let bValue = b[orderBy];

      // Handle null/undefined values
      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return 1;
      if (bValue == null) return -1;

      // Handle string comparison
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }

      if (order === 'asc') {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });
  }, [users, order, orderBy]);

  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>
            <TableSortLabel
              active={orderBy === 'name'}
              direction={orderBy === 'name' ? order : 'asc'}
              onClick={() => handleRequestSort('name')}
            >
              Name
            </TableSortLabel>
          </TableCell>
          <TableCell>
            <TableSortLabel
              active={orderBy === 'email'}
              direction={orderBy === 'email' ? order : 'asc'}
              onClick={() => handleRequestSort('email')}
            >
              Email
            </TableSortLabel>
          </TableCell>
          <TableCell>
            <TableSortLabel
              active={orderBy === 'phone'}
              direction={orderBy === 'phone' ? order : 'asc'}
              onClick={() => handleRequestSort('phone')}
            >
              Phone
            </TableSortLabel>
          </TableCell>
          <TableCell>
            <TableSortLabel
              active={orderBy === 'nationalId'}
              direction={orderBy === 'nationalId' ? order : 'asc'}
              onClick={() => handleRequestSort('nationalId')}
            >
              National ID
            </TableSortLabel>
          </TableCell>
          <TableCell>Address</TableCell>
          <TableCell>Roles</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {sortedUsers.map((u) => (
          <TableRow key={u.id}>
            <TableCell>
              {(() => {
                const hasRoles = getRoleTags(u).length > 0;
                if (hasRoles && !canViewUnmasked) {
                  // Show only masking icon for users with roles when access is denied
                  return (
                    <span style={{ opacity: 0.6, cursor: 'not-allowed' }}>
                      👁️ {u.name}
                    </span>
                  );
                }
                
                // Show clickable name for users without roles or when access is granted
                return (
                  <span 
                    style={{ 
                      cursor: canViewUnmasked ? 'pointer' : 'default',
                      color: canViewUnmasked ? '#1976d2' : 'inherit',
                      textDecoration: canViewUnmasked ? 'underline' : 'none'
                    }}
                    onClick={() => canViewUnmasked && navigate(`/users/${u.id}`)}
                  >
                    {u.name}
                  </span>
                );
              })()}
            </TableCell>
            <TableCell>{canViewUnmasked ? u.email : maskEmail(u.email)}</TableCell>
            <TableCell>{canViewUnmasked ? u.phone : maskPhone(u.phone)}</TableCell>
            <TableCell>{canViewUnmasked ? u.nationalId : maskNationalId(u.nationalId)}</TableCell>
            <TableCell>{canViewUnmasked ? u.address : maskAddress(u.address)}</TableCell>
            <TableCell>
              <Stack direction="row" spacing={0.5} flexWrap="wrap">
                {getRoleTags(u).map((r) => (
                  <Chip key={r} label={r} size="small" />
                ))}
              </Stack>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function getRoleTags(user) {
  const tags = [];
  if (user?.type === "real" && user?.isLegalRepresentative) {
    tags.push("Legal Representative");
  }
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  for (const r of roles) {
    if (String(r).toLowerCase() === "seller") continue; // never show seller in legal user table
    tags.push(r);
  }
  return tags;
}
