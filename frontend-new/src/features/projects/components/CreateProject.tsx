import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Paper,
} from '@mui/material';
import { useProjectStore } from '../store/project.store';
import AddProjectForm from './AddProjectForm';
import { useTranslation } from 'react-i18next';
import { getStoredUser } from '../utils/authStorage';
import CreatePost from '../../../features/posts/components/CreatePost';

const CreateProject: React.FC = () => {
  const navigate = useNavigate();
  const { addProject } = useProjectStore();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [createPostOpen, setCreatePostOpen] = useState(false);
  const [createdProject, setCreatedProject] = useState<any>(null);
  const { t } = useTranslation();

  console.log('CreateProject render');

  const handleSubmit = async (payload: any) => {
    setError('');
    setSuccess('');
    setIsLoading(true);

    try {
      console.log('CreateProject handleSubmit start', { payload });
      const { ownerSelectedUser } = payload;

      const createBody: any = {
        projectname: payload.projectname.trim(),
        project_domain: payload.projectDomain || '',
      };

      const incomingMilestones = Array.isArray(payload.schedule?.milestones) ? payload.schedule.milestones : [];
      const cleanMilestones = incomingMilestones
        .filter((m: any) => m.name && m.name.trim() !== '')
        .map((m: any) => {
          const cleaned: any = { ...m };
          if (cleaned.plannedDate === null || cleaned.plannedDate === undefined || cleaned.plannedDate === '') {
            delete cleaned.plannedDate;
          }
          if (cleaned.endDate === null || cleaned.endDate === undefined || cleaned.endDate === '') {
            delete cleaned.endDate;
          }
          if (cleaned.date === null || cleaned.date === undefined || cleaned.date === '') {
            delete cleaned.date;
          }
          return cleaned;
        });
      if (cleanMilestones.length > 0) {
        createBody.schedule = {
          milestones: cleanMilestones,
        };
      }

      console.log('CreateProject payload', { payload, createBody, incomingMilestones });

      const owner = ownerSelectedUser || getStoredUser();
      if (owner?.id) {
        createBody.team = [
          {
            role: 'Project Owner',
            userId: owner.id,
            name: owner.name || owner.username || owner.email,
            category: 'team',
            assignment: {
              targetUserId: owner.id,
              masking: 'private',
              createdAt: new Date().toISOString(),
            },
          },
        ];
      }

      const token = localStorage.getItem('access_token') || localStorage.getItem('token');
      console.log('CreateProject fetch start', { url: `${import.meta.env.VITE_API_BASE_URL || ''}/api/v1/projects`, token: !!token });
      const resp = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/v1/projects`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(createBody),
      });

      console.log('CreateProject response status', resp.status);

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        console.log('CreateProject error body', errBody);
        throw new Error(errBody?.message || errBody?.error || resp.statusText || 'Request failed');
      }

      const created = await resp.json();
      console.log('CreateProject created', created);
      const newProject = created?.project || created;
      if (!newProject?.id) throw new Error('Invalid response from server');

      setCreatedProject(newProject);
      if (addProject) addProject(newProject);

      setCreatePostOpen(true);
    } catch (err: any) {
      console.error('CreateProject error', err);
      setError(err.message || t('errorCreatingProject'));
    } finally {
      setIsLoading(false);
    }
  };

  const handlePostCreated = () => {
    setCreatedProject(null);
    setCreatePostOpen(false);
    setTimeout(() => {
      navigate('/projects');
    }, 500);
  };

  const handlePostClose = () => {
    setCreatedProject(null);
    setCreatePostOpen(false);
    setTimeout(() => {
      navigate('/projects');
    }, 500);
  };

  const defaultContent = createdProject ? `Created a new project: ${createdProject.projectname || createdProject.name || ''}` : '';

  console.log('CreateProject render end');

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        <Paper sx={{ p: 3 }}>
          <AddProjectForm
            onSubmit={handleSubmit}
            submitLabel={t('projects_create_button')}
            loading={isLoading}
            error={error}
            success={success}
            onError={setError}
          />
        </Paper>
      </Box>
      <CreatePost
        open={createPostOpen}
        onClose={handlePostClose}
        onPostCreated={handlePostCreated}
        defaultContent={defaultContent}
      />
    </Container>
  );
};

export default CreateProject;
