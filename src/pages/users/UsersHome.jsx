import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import UsersSidebar from "./UsersSidebar.jsx";
import { useNavigate } from "react-router-dom";

export default function UsersHome() {
  const navigate = useNavigate();
  return (
    <Box sx={{ display: "flex", minHeight: "calc(100vh - 120px)" }}>
      <UsersSidebar onSelectUser={(u) => navigate(`/users/${u.id}`)} />
      <Box sx={{ flex: 1, p: 3 }}>
        <Typography variant="h5" sx={{ mb: 2 }}>
          کاربران
        </Typography>
        <Typography color="text.secondary">
          از سایدبار چپ یک کاربر را جستجو یا انتخاب کنید.
        </Typography>
      </Box>
    </Box>
  );
}
