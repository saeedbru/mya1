import React, { useState, useEffect, useMemo } from "react";
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Button,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Chip,
    Box,
    Typography,
} from "@mui/material";
import { apiFetch } from "../../utils/api";
import { t } from "../../i18n";
import { displayName } from "../../components/common/UserAvatar.jsx";

export default function AssignTaskDialog({
    open,
    onClose,
    targetUser, // User to whom the task will be assigned
    onTaskAssigned // Callback to refresh data after task assignment
}) {
    const [projects, setProjects] = useState([]);
    const [activities, setActivities] = useState([]);
    const [selectedProject, setSelectedProject] = useState("");
    const [selectedActivity, setSelectedActivity] = useState("");
    const [taskName, setTaskName] = useState("");
    const [taskDescription, setTaskDescription] = useState("");
    const [taskDueDate, setTaskDueDate] = useState("");
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Load projects when dialog opens
    useEffect(() => {
        if (!open) return;
        const loadData = async () => {
            setLoading(true);
            try {
                const [projRes, actRes] = await Promise.all([
                    apiFetch("/projects"),
                    apiFetch("/activitys")
                ]);
                const projData = projRes.ok ? await projRes.json() : [];
                const actData = actRes.ok ? await actRes.json() : [];
                setProjects(Array.isArray(projData) ? projData : []);
                setActivities(Array.isArray(actData) ? actData : []);
            } catch (err) {
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [open]);

    // Filter activities based on selected project
    const filteredActivities = useMemo(() => {
        if (!selectedProject) return activities;
        return activities.filter(act => {
            const projectId = act.projectID || act.projectId || act.projectid;
            return String(projectId) === String(selectedProject);
        });
    }, [activities, selectedProject]);

    // Reset form when dialog closes
    useEffect(() => {
        if (!open) {
            setSelectedProject("");
            setSelectedActivity("");
            setTaskName("");
            setTaskDescription("");
            setTaskDueDate("");
        }
    }, [open]);

    const handleSubmit = async () => {
        if (!selectedActivity || !taskName.trim()) {
            alert(t("fillRequiredFields"));
            return;
        }

        setSubmitting(true);
        try {
            const taskData = {
                name: taskName.trim(),
                notes: taskDescription.trim(),
                endDate: taskDueDate || undefined,
                assignees: targetUser ? [targetUser.email || targetUser.id] : []
            };

            const response = await apiFetch(`/activitys/${selectedActivity}/schedule/tasks`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(taskData)
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            alert(t("taskAssignedSuccessfully"));
            onTaskAssigned?.();
            onClose();
        } catch (err) {
            alert(t("taskAssignFailed"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
            <DialogTitle>
                {t("assignNewTask")}
                {targetUser && (
                    <Typography variant="body2" color="textSecondary">
                        {t("assignTo")}: {displayName(targetUser)}
                    </Typography>
                )}
            </DialogTitle>

            <DialogContent dividers>
                {loading ? (
                    <Box sx={{ textAlign: 'center', py: 2 }}>
                        {t("loading")}
                    </Box>
                ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {/* Project Selection */}
                        <FormControl fullWidth>
                            <InputLabel>{t("project")}</InputLabel>
                            <Select
                                value={selectedProject}
                                onChange={(e) => {
                                    setSelectedProject(e.target.value);
                                    setSelectedActivity(""); // Reset activity when project changes
                                }}
                                label={t("project")}
                            >
                                {projects.map((project) => (
                                    <MenuItem key={project.id} value={project.id}>
                                        {project.projectname || project.name || `Project ${project.id}`}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {/* Activity Selection */}
                        <FormControl fullWidth>
                            <InputLabel>{t("activity")}</InputLabel>
                            <Select
                                value={selectedActivity}
                                onChange={(e) => setSelectedActivity(e.target.value)}
                                label={t("activity")}
                                disabled={!selectedProject}
                            >
                                {filteredActivities.map((activity) => (
                                    <MenuItem key={activity.id} value={activity.id}>
                                        {activity.activityname || activity.name || `Activity ${activity.id}`}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        {/* Task Name */}
                        <TextField
                            fullWidth
                            label={`${t("taskName")} *`}
                            value={taskName}
                            onChange={(e) => setTaskName(e.target.value)}
                            required
                        />

                        {/* Task Description */}
                        <TextField
                            fullWidth
                            label={t("taskDescription")}
                            value={taskDescription}
                            onChange={(e) => setTaskDescription(e.target.value)}
                            multiline
                            rows={3}
                        />

                        {/* Due Date */}
                        <TextField
                            fullWidth
                            label={t("dueDate")}
                            type="date"
                            value={taskDueDate}
                            onChange={(e) => setTaskDueDate(e.target.value)}
                            InputLabelProps={{ shrink: true }}
                        />

                        {/* Assignee Display */}
                        {targetUser && (
                            <Box>
                                <Typography variant="subtitle2" gutterBottom>
                                    {t("assignee")}:
                                </Typography>
                                <Chip
                                    label={displayName(targetUser)}
                                    variant="outlined"
                                    color="primary"
                                />
                            </Box>
                        )}
                    </Box>
                )}
            </DialogContent>

            <DialogActions>
                <Button onClick={onClose} disabled={submitting}>
                    {t("cancel")}
                </Button>
                <Button
                    onClick={handleSubmit}
                    variant="contained"
                    disabled={loading || submitting || !selectedActivity || !taskName.trim()}
                >
                    {submitting
                        ? t("assigning")
                        : t("assignTask")
                    }
                </Button>
            </DialogActions>
        </Dialog>
    );
}