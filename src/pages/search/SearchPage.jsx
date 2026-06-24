import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../utils/api';
import { t } from '../../i18n';
import styles from './SearchPage.module.css';
import { Link } from 'react-router-dom';
import UserAvatar, { displayName } from '../../components/common/UserAvatar';
import Fuse from 'fuse.js';
import { setTitle } from '../../utils/title';

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const [results, setResults] = useState({
    users: [],
    posts: [],
    projects: [],
    activities: [],
    resources: [],
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) return;

    const searchAll = async () => {
      setLoading(true);
      try {
        // Fetch all data
        const [users, posts, projects, activities, resources] = await Promise.all([
          apiFetch('/public/users').then(r => r.json()).catch(() => []),
          apiFetch('/public/posts').then(r => r.json()).catch(() => []),
          apiFetch('/public/projects').then(r => r.json()).catch(() => []),
          apiFetch('/public/activitys').then(r => r.json()).catch(() => []),
          apiFetch('/public/resources').then(r => r.json()).catch(() => []),
        ]);

        // Fuzzy search configuration
        const fuseOptions = {
          includeScore: true,
          threshold: 0.4, // 0.0 = perfect match, 1.0 = match anything
          distance: 100,
          minMatchCharLength: 2,
          ignoreLocation: true,
          useExtendedSearch: true
        };

        // Search users with fuzzy matching
        const usersFuse = new Fuse(Array.isArray(users) ? users : [], {
          ...fuseOptions,
          keys: [
            { name: 'username', weight: 2 },
            { name: 'name', weight: 2 },
            { name: 'email', weight: 1 },
            { name: 'bio', weight: 0.5 }
          ]
        });

        // Search posts
        const postsFuse = new Fuse(Array.isArray(posts) ? posts : [], {
          ...fuseOptions,
          keys: [
            { name: 'text', weight: 2 },
            { name: 'username', weight: 1 }
          ]
        });

        // Search projects
        const projectsFuse = new Fuse(Array.isArray(projects) ? projects : [], {
          ...fuseOptions,
          keys: [
            { name: 'projectname', weight: 2 },
            { name: 'projectnameFa', weight: 2 },
            { name: 'title', weight: 2 },
            { name: 'titleFa', weight: 2 },
            { name: 'description', weight: 1 },
            { name: 'descriptionFa', weight: 1 },
            { name: 'tags', weight: 0.5 }
          ]
        });

        // Search activities
        const activitiesFuse = new Fuse(Array.isArray(activities) ? activities : [], {
          ...fuseOptions,
          keys: [
            { name: 'activityname', weight: 2 },
            { name: 'activitynameFa', weight: 2 },
            { name: 'title', weight: 2 },
            { name: 'titleFa', weight: 2 },
            { name: 'description', weight: 1 },
            { name: 'descriptionFa', weight: 1 },
            { name: 'tags', weight: 0.5 }
          ]
        });

        // Search resources
        const resourcesFuse = new Fuse(Array.isArray(resources) ? resources : [], {
          ...fuseOptions,
          keys: [
            { name: 'resourcename', weight: 2 },
            { name: 'resourcenameFa', weight: 2 },
            { name: 'title', weight: 2 },
            { name: 'titleFa', weight: 2 },
            { name: 'description', weight: 1 },
            { name: 'descriptionFa', weight: 1 },
            { name: 'tags', weight: 0.5 }
          ]
        });

        // Perform fuzzy search
        setResults({
          users: usersFuse.search(query).map(r => r.item).slice(0, 10),
          posts: postsFuse.search(query).map(r => r.item).slice(0, 10),
          projects: projectsFuse.search(query).map(r => r.item).slice(0, 10),
          activities: activitiesFuse.search(query).map(r => r.item).slice(0, 10),
          resources: resourcesFuse.search(query).map(r => r.item).slice(0, 10),
        });
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setLoading(false);
      }
    };

    searchAll();
  }, [query]);

  const totalResults = Object.values(results).reduce((sum, arr) => sum + arr.length, 0);

  // Dynamic title: A1 – Search – <query>
  useEffect(() => {
    const q = (query || '').trim();
    setTitle(t('search') || 'Search', q);
  }, [query]);

  if (!query.trim()) {
    return (
      <div className={styles.container}>
        <h2>{t("search")}</h2>
        <p>{t("enterSearchQuery")}</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <h2>{t("searchResults")}: "{query}"</h2>
      {loading ? (
        <p>{t("loading")}</p>
      ) : totalResults === 0 ? (
        <p>{t("noResults")}</p>
      ) : (
        <div className={styles.results}>
          {/* Users */}
          {results.users.length > 0 && (
            <section className={styles.section}>
              <h3>{t("users")} ({results.users.length})</h3>
              <div className={styles.userList}>
                {results.users.map(user => (
                  <Link key={user.id} to={`/users/${user.id}`} className={styles.userCard}>
                    <UserAvatar user={user} size={48} />
                    <div className={styles.userInfo}>
                      <div className={styles.username}>{displayName(user)}</div>
                      {user.bio && <div className={styles.bio}>{user.bio.substring(0, 100)}</div>}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Posts */}
          {results.posts.length > 0 && (
            <section className={styles.section}>
              <h3>{t("posts")} ({results.posts.length})</h3>
              <div className={styles.itemList}>
                {results.posts.map(post => (
                  <Link key={post.id} to={`/posts/${post.id}`} className={styles.itemCard}>
                    <div className={styles.itemTitle}>{post.username}</div>
                    <div className={styles.itemDesc}>{post.text?.substring(0, 150)}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Projects */}
          {results.projects.length > 0 && (
            <section className={styles.section}>
              <h3>{t("projects")} ({results.projects.length})</h3>
              <div className={styles.itemList}>
                {results.projects.map(project => (
                  <Link key={project.id} to={`/projects/${project.id}`} className={styles.itemCard}>
                    <div className={styles.itemTitle}>{project.projectname}</div>
                    <div className={styles.itemDesc}>{project.description?.substring(0, 150)}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Activities */}
          {results.activities.length > 0 && (
            <section className={styles.section}>
              <h3>{t("activities")} ({results.activities.length})</h3>
              <div className={styles.itemList}>
                {results.activities.map(activity => (
                  <Link key={activity.id} to={`/activitys/${activity.id}`} className={styles.itemCard}>
                    <div className={styles.itemTitle}>{activity.activityname}</div>
                    <div className={styles.itemDesc}>{activity.description?.substring(0, 150)}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Resources */}
          {results.resources.length > 0 && (
            <section className={styles.section}>
              <h3>{t("resources")} ({results.resources.length})</h3>
              <div className={styles.itemList}>
                {results.resources.map(resource => (
                  <Link key={resource.id} to={`/resources/${resource.id}`} className={styles.itemCard}>
                    <div className={styles.itemTitle}>{resource.resourcename}</div>
                    <div className={styles.itemDesc}>{resource.description?.substring(0, 150)}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}

        </div>
      )}
    </div>
  );
}
