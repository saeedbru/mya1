import React, { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Select from "@mui/material/Select";
import MenuItem from "@mui/material/MenuItem";
import InputLabel from "@mui/material/InputLabel";
import FormControl from "@mui/material/FormControl";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import TextField from "@mui/material/TextField";
import UserInput from "./userInput.js";
import config from "../../utils/config.js";
import { getRoleTagsForSidebar } from "../../utils/userDisplay.js";

// Users left sidebar, visually aligned with Material user list (reference only)
export default function UsersSidebar({ onSelectUser }) {
  const apiBase = config.getAPIBaseURL();
  const [users, setUsers] = useState([]);
  const [typeFilter, setTypeFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState({
    name: "",
    email: "",
    type: "real",
    roles: [],
    isLegalRepresentative: false,
    orgId: "",
  });

  const debouncedQuery = useDebounce(searchQuery, 350);

  useEffect(() => {
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, typeFilter, roleFilter]);

  async function loadUsers() {
    const params = new URLSearchParams();
    if (debouncedQuery) params.set("search", debouncedQuery);
    if (typeFilter !== "all") params.set("type", typeFilter);
    if (roleFilter.length) params.set("role", roleFilter.join(","));
    const url = `${apiBase}/api/users?${params.toString()}`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : (data?.items || []));
    } catch (e) {
      console.error("Failed to load users", e);
    }
  }

  async function searchUsers(query) {
    const url = `${apiBase}/api/users/search?query=${encodeURIComponent(query)}`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      return Array.isArray(data) ? data : (data?.items || []);
    } catch (e) {
      console.error("Failed to search users", e);
      return [];
    }
  }

  function handleUserSelected(user) {
    onSelectUser?.(user);
  }

  function handleCreateNew(query) {
    setCreateDraft((d) => ({ ...d, name: query }));
    setIsCreateOpen(true);
  }

  async function submitCreate() {
    const body = {
      name: createDraft.name?.trim(),
      email: createDraft.email?.trim(),
      type: createDraft.type,
      roles: createDraft.roles,
      isLegalRepresentative: !!createDraft.isLegalRepresentative,
      orgId: createDraft.orgId || undefined,
    };
    try {
      const res = await fetch(`${apiBase}/api/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Create failed: ${res.status}`);
      const newUser = await res.json();
      // optimistic insert
      setUsers((prev) => [newUser, ...prev]);
      setIsCreateOpen(false);
      onSelectUser?.(newUser);
    } catch (e) {
      console.error("Create user error", e);
    }
  }

  const filtered = useMemo(() => users, [users]);

  return (
    <Box sx={{ width: 320, p: 2, borderRight: "1px solid #eee", position: "sticky", top: 0 }}>
      <Typography variant="h6" sx={{ mb: 1 }}>کاربران و نقش‌ها</Typography>
      <UserInput
        value={searchQuery}
        onChange={setSearchQuery}
        onSearch={searchUsers}
        onSelect={handleUserSelected}
        allowCreate={true}
        onCreateNew={handleCreateNew}
      />
      <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel id="type-filter-label">نوع کاربر</InputLabel>
          <Select
            labelId="type-filter-label"
            label="نوع کاربر"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <MenuItem value="all">همه</MenuItem>
            <MenuItem value="real">حقیقی</MenuItem>
            <MenuItem value="legal">حقوقی</MenuItem>
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel id="role-filter-label">نقش‌ها</InputLabel>
          <Select
            multiple
            labelId="role-filter-label"
            label="نقش‌ها"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            renderValue={(selected) => selected.join(", ")}
          >
            {distinctRoles(users).map((r) => (
              <MenuItem key={r} value={r}>{r}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Stack>
      <Divider sx={{ my: 2 }} />
      <Stack spacing={1}>
        {filtered.length === 0 ? (
          <Typography color="text.secondary">کاربری یافت نشد.</Typography>
        ) : (
          filtered.map((u) => (
            <Box key={u.id} sx={{ p: 1, borderRadius: 1, '&:hover': { backgroundColor: '#fafafa' }, cursor: 'pointer' }} onClick={() => handleUserSelected(u)}>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{u.name}</Typography>
              <Stack direction="row" spacing={0.5} flexWrap="wrap">
                {getRoleTagsForSidebar(u).slice(0, 3).map((t) => (
                  <Chip key={t} label={t} size="small" />
                ))}
                {getRoleTagsForSidebar(u).length > 3 && (
                  <Chip label={`+${getRoleTagsForSidebar(u).length - 3}`} size="small" variant="outlined" />
                )}
              </Stack>
            </Box>
          ))
        )}
      </Stack>

      <Dialog open={isCreateOpen} onClose={() => setIsCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>ایجاد کاربر جدید</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={createDraft.name} onChange={(e) => setCreateDraft({ ...createDraft, name: e.target.value })} />
            <TextField label="Email" value={createDraft.email} onChange={(e) => setCreateDraft({ ...createDraft, email: e.target.value })} />
            <FormControl>
              <InputLabel id="create-type-label">نوع کاربر</InputLabel>
              <Select labelId="create-type-label" label="نوع کاربر" value={createDraft.type} onChange={(e) => setCreateDraft({ ...createDraft, type: e.target.value })}>
                <MenuItem value="real">حقیقی</MenuItem>
                <MenuItem value="legal">حقوقی</MenuItem>
              </Select>
            </FormControl>
            <TextField label="Roles (comma separated)" value={createDraft.roles.join(", ")} onChange={(e) => setCreateDraft({ ...createDraft, roles: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
            <FormControl>
              <Stack direction="row" alignItems="center" spacing={1}>
                <input type="checkbox" id="isLegRep" checked={createDraft.isLegalRepresentative} onChange={(e) => setCreateDraft({ ...createDraft, isLegalRepresentative: e.target.checked })} />
                <label htmlFor="isLegRep">نماینده قانونی</label>
              </Stack>
            </FormControl>
            {createDraft.type === "real" && (
              <TextField label="شناسه سازمان (در صورت نمایندگی)" value={createDraft.orgId} onChange={(e) => setCreateDraft({ ...createDraft, orgId: e.target.value })} />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsCreateOpen(false)}>انصراف</Button>
          <Button variant="contained" onClick={submitCreate}>ایجاد</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function distinctRoles(list) {
  const set = new Set();
  for (const u of list) {
    for (const r of (Array.isArray(u?.roles) ? u.roles : [])) {
      if (String(r).toLowerCase() === "seller") continue; // never show seller in this context
      set.add(r);
    }
  }
  return Array.from(set).sort();
}

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
