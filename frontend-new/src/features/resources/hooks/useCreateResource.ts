import { useState, useEffect, useMemo, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreateResourceData } from '../types/resource.types';
import resourceService from '../services/resource.service';
import { apiFetch } from '../../../utils/api';
import { userCanEditActivity } from '../../projects/utils/contentOwnership';

export const useCreateResource = (source?: string, activityId?: string, isOpen?: boolean, projectId?: string, onSuccess?: (resource: any) => void) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const createResourceSchema = yup.object().shape({
    title: yup.string().min(3, t('resource_title_min_length')).max(255, t('resource_title_max_length')).required(t('resource_title_required')),
    type: yup.string().optional(),
    servicename: yup.string().nullable()
  });

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [createdResource, setCreatedResource] = useState<any>(null);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<any>(null);
  const [providerName, setProviderName] = useState('');
  const [projects, setProjects] = useState<any[]>([]);
  const [projectSearch, setProjectSearch] = useState('');
  const [activities, setActivities] = useState<any[]>([]);
  const [activitySearch, setActivitySearch] = useState('');
  const [isActivityLocked, setIsActivityLocked] = useState(false);
  const [isProjectLocked, setIsProjectLocked] = useState(false);

  const editableActivities = useMemo(
    () => activities.filter(userCanEditActivity),
    [activities]
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    reset,
  } = useForm<any>({
    resolver: yupResolver(createResourceSchema) as any,
    defaultValues: {
      title: '',
      type: 'material'
    }
  });

  const resourceType = watch('type');

  const filteredActivities = useMemo(() => {
    const selectedProject = projects.find(
      (p) => (p.projectname || p.name || '').toLowerCase() === projectSearch.toLowerCase()
    );
    if (!selectedProject) {
      return editableActivities.filter((a) => !a.projectID || a.projectID === null || a.projectID === '');
    }
    return editableActivities.filter((a) => String(a.projectID) === String(selectedProject.id));
  }, [editableActivities, projectSearch, projects]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (activityId && activities.length > 0) {
      const activity = activities.find((a) => String(a.id) === String(activityId));
      if (activity) {
        setActivitySearch(activity.name || activity.title || '');
        const project = projects.find((p) => String(p.id) === String(activity.projectID));
        if (project) {
          setProjectSearch(project.projectname || project.name || '');
        }
        setIsActivityLocked(true);
        setIsProjectLocked(true);
      }
    } else if (projectId && projects.length > 0) {
      const project = projects.find((p) => String(p.id) === String(projectId));
      if (project) {
        setProjectSearch(project.projectname || project.name || '');
        setIsProjectLocked(true);
      }
    }
  }, [isOpen, activityId, projectId, activities, projects]);

  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [projectsRes, activitiesRes, usersRes] = await Promise.all([
          apiFetch('/api/v1/projects?editableOnly=true'),
          apiFetch('/api/v1/activities'),
          apiFetch('/users/public')
        ]);

        if (projectsRes.ok) {
          const payload = await projectsRes.json();
          const projectsData = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
          setProjects(projectsData);
        }

        if (activitiesRes.ok) {
          const payload = await activitiesRes.json();
          const activitiesData = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
          setActivities(activitiesData);
        }

        if (usersRes.ok) {
          const payload = await usersRes.json();
          const usersData = Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : [];
          setAllUsers(usersData);
        }
      } catch (err) {
        console.error('Failed to fetch initial data:', err);
      }
    };

    fetchInitialData();
  }, []);

  useEffect(() => {
    if (!isOpen || allUsers.length > 0) {
      return;
    }

    let cancelled = false;

    apiFetch('/users/public')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled) {
          const usersData = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
          setAllUsers(usersData);
        }
      })
      .catch((err) => console.error('Failed to fetch users for resource suggestions:', err));

    return () => {
      cancelled = true;
    };
  }, [isOpen, allUsers.length]);

  const onSubmit = useCallback(async (data: any) => {
    setError('');
    setSuccess('');
    setCreatedResource(null);
    setIsLoading(true);

    try {
      const selectedProject = projects.find(
        (p) => (p.projectname || p.name || '').toLowerCase() === projectSearch.toLowerCase()
      );
      const selectedActivity = filteredActivities.find(
        (a) => (a.name || a.title || '').toLowerCase() === activitySearch.toLowerCase()
      );

      const payload: CreateResourceData = {
        title: data.title,
        type: data.type,
        project_id: selectedProject?.id,
        activity_id: selectedActivity?.id,
        provider: selectedProvider?.email || selectedProvider?.username || providerName,
        servicename: data.servicename,
        isDeliverable: source === 'deliverables',
        offered_count: 1,
        sold_count: 0,
        available_count: 1
      };

      if (activityId) {
        payload.activity_id = String(activityId);
      }

      const newResource = await resourceService.createResource(payload);
      setCreatedResource(newResource);
      setSuccess(t('resource_added_success'));

      if (onSuccess) {
        onSuccess(newResource);
      } else {
        setTimeout(() => {
          navigate('/resources');
        }, 1000);
      }
    } catch (err: any) {
      console.error('Error creating resource:', err);
      const errorMessage = err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to create resource';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, [projects, projectSearch, filteredActivities, activitySearch, selectedProvider, providerName, source, activityId, t, navigate, onSuccess]);

  const handleReset = useCallback(() => {
      reset({
        title: '',
        type: 'material'
      });
    setProjectSearch('');
    setActivitySearch('');
    setSelectedProvider(null);
    setProviderName('');
    setError('');
    setSuccess('');
    setCreatedResource(null);
    setIsActivityLocked(false);
    setIsProjectLocked(false);
  }, [reset]);

  return {
    isLoading,
    error,
    success,
    createdResource,
    allUsers,
    selectedProvider,
    providerName,
    projects,
    projectSearch,
    activities,
    activitySearch,
    filteredActivities,
    resourceType,
    register,
    handleSubmit,
    errors,
    watch,
    onSubmit,
    handleReset,
    setProjectSearch,
    setActivitySearch,
    setSelectedProvider,
    setProviderName,
    isActivityLocked,
    isProjectLocked,
    reset: handleReset
  };
};
