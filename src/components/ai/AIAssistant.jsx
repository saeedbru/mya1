import React, { useState, useEffect } from "react";
import styles from "./AIAssistant.module.css";
import { useI18n } from "../../i18n/I18nContext";

const AIAssistant = ({ project, activity, material, activities, stakeholders, materials, tools }) => {
  const { t } = useI18n();
  const [insights, setInsights] = useState([]);
  const [question, setQuestion] = useState("");
  const [chatHistory, setChatHistory] = useState([]);

  const generateInsights = () => {
    const newInsights = [];

    // Determine entity type
    const entityType = material ? 'material' : activity ? 'activity' : 'project';
    const entity = material || activity || project;

    // Analyze overdue activities
    const overdueActivities = (activities || []).filter(a => {
      if (!a.endDate) return false;
      const endDate = new Date(a.endDate);
      const today = new Date();
      return endDate < today && a.status !== "completed";
    });

    if (overdueActivities.length > 0) {
      const activityNames = overdueActivities.slice(0, 2).map(a => a.title || a.activityname).join('، ');
      newInsights.push({
        type: "warning",
        icon: "⚠️",
        title: `${overdueActivities.length} ${t('ai_overdue_activities')}`,
        description: t('ai_overdue_activities_desc', { activities: activityNames }),
        action: t('ai_view_action'),
        priority: "high"
      });
    }

    // Team analysis (for projects and activities)
    if (entityType !== 'material') {
      const teamSize = (stakeholders || []).filter(s =>
        s.role && s.role !== "Client"
      ).length;

      if (teamSize < 3) {
        newInsights.push({
          type: "info",
          icon: "👥",
          title: t('ai_small_team_title'),
          description: t('ai_small_team_desc'),
          action: t('ai_add_member_action'),
          priority: "medium"
        });
      }
    }

    // Document review
    const hasDocuments = entity?.documents?.length > 0;
    if (!hasDocuments) {
      newInsights.push({
        type: "info",
        icon: "📄",
        title: t('ai_incomplete_docs_title'),
        description: t('ai_incomplete_docs_desc'),
        action: t('ai_upload_action'),
        priority: "low"
      });
    }

    // Progress calculation (for projects with activities)
    if (entityType === 'project' && activities) {
      const completedActivities = (activities || []).filter(a => a.status === "completed").length;
      const totalActivities = activities?.length || 0;
      const progress = totalActivities > 0 ? Math.round((completedActivities / totalActivities) * 100) : 0;

      if (progress > 0 && progress < 100) {
        newInsights.push({
          type: "success",
          icon: "📊",
          title: t('ai_progress_title', { percent: progress }),
          description: t('ai_progress_desc', { completed: completedActivities, total: totalActivities }),
          action: t('ai_report_action'),
          priority: "info"
        });
      }
    }

    setInsights(newInsights);
  };

  useEffect(() => {
    if (project || activity || material) {
      generateInsights();
    }
  }, [project, activity, material, activities, stakeholders, materials, tools]);

  const handleAskQuestion = async () => {
    if (!question.trim()) return;

    const userMessage = { role: "user", text: question };
    setChatHistory(prev => [...prev, userMessage]);

    // AI response simulation (will be replaced with real API in the future)
    setTimeout(() => {
      const aiResponse = generateAIResponse(question);
      setChatHistory(prev => [...prev, { role: "ai", text: aiResponse }]);
    }, 500);

    setQuestion("");
  };

  const generateAIResponse = (query) => {
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes("عقب") || lowerQuery.includes("تاخیر")) {
      const overdue = activities?.filter(a => {
        if (!a.endDate) return false;
        return new Date(a.endDate) < new Date() && a.status !== "completed";
      });
      return t('ai_response_overdue', { count: overdue?.length || 0 });
    }

    if (lowerQuery.includes("تیم") || lowerQuery.includes("عضو")) {
      return t('ai_response_team', { count: stakeholders?.length || 0 });
    }

    if (lowerQuery.includes("پیشرفت") || lowerQuery.includes("وضعیت")) {
      const completed = activities?.filter(a => a.status === "completed").length || 0;
      const total = activities?.length || 0;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return t('ai_response_progress', { percent, completed, total });
    }

    return t('ai_response_default');
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case "high": return "#ff4444";
      case "medium": return "#ff9800";
      case "low": return "#2196f3";
      default: return "#4caf50";
    }
  };

  return (
    <div className={styles.aiAssistant}>
      {/* Beta Notice */}
      <div className={styles.betaNotice}>
        <span className={styles.betaIcon}>🚧</span>
        <div className={styles.betaText}>
          <strong>{t('ai_beta_title')}</strong>
          <p>{t('ai_beta_message')}</p>
        </div>
      </div>

      {/* Header */}
      <div className={styles.header}>
        <h3>
          <span className={styles.icon}>🤖</span>
          {t('ai_assistant_title')}
        </h3>
      </div>

      {/* Project Health Score */}
      <div className={styles.healthScore}>
        <div className={styles.scoreCircle}>
          <svg width="80" height="80" viewBox="0 0 80 80">
            <circle
              cx="40"
              cy="40"
              r="35"
              fill="none"
              stroke="#e0e0e0"
              strokeWidth="8"
            />
            <circle
              cx="40"
              cy="40"
              r="35"
              fill="none"
              stroke="#4caf50"
              strokeWidth="8"
              strokeDasharray={`${220 * 0.75} 220`}
              strokeDashoffset="0"
              transform="rotate(-90 40 40)"
            />
          </svg>
          <div className={styles.scoreText}>75</div>
        </div>
        <div className={styles.scoreLabel}>{t('ai_health_score')}</div>
      </div>

      {/* Insights & Suggestions */}
      <div className={styles.insightsSection}>
        <h4>💡 {t('ai_insights_title')}</h4>
        <div className={styles.insightsList}>
          {insights.map((insight, idx) => (
            <div
              key={idx}
              className={styles.insightCard}
              style={{ borderRightColor: getPriorityColor(insight.priority) }}
            >
              <div className={styles.insightHeader}>
                <span className={styles.insightIcon}>{insight.icon}</span>
                <span className={styles.insightTitle}>{insight.title}</span>
              </div>
              <div className={styles.insightDescription}>{insight.description}</div>
              {insight.action && (
                <button className={styles.insightAction}>{insight.action}</button>
              )}
            </div>
          ))}

          {insights.length === 0 && (
            <div className={styles.noInsights}>
              <span>✅</span>
              <p>{t('ai_all_good')}</p>
            </div>
          )}
        </div>
      </div>

      {/* AI Chat Interface */}
      <div className={styles.chatSection}>
        <h4>💬 {t('ai_chat_title')}</h4>

        <div className={styles.chatHistory}>
          {chatHistory.map((msg, idx) => (
            <div
              key={idx}
              className={msg.role === "user" ? styles.userMessage : styles.aiMessage}
            >
              {msg.text}
            </div>
          ))}
        </div>

        <div className={styles.chatInput}>
          <input
            type="text"
            placeholder={t('ai_chat_placeholder')}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyPress={(e) => e.key === "Enter" && handleAskQuestion()}
          />
          <button onClick={handleAskQuestion} disabled={!question.trim()}>
            {t('ai_send_button')}
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className={styles.quickActions}>
        <h4>⚡ {t('ai_quick_actions_title')}</h4>
        <div className={styles.actionButtons}>
          <button className={styles.actionBtn}>
            <span>📈</span>
            <span>{t('ai_generate_report')}</span>
          </button>
          <button className={styles.actionBtn}>
            <span>🎯</span>
            <span>{t('ai_optimize')}</span>
          </button>
          <button className={styles.actionBtn}>
            <span>🔍</span>
            <span>{t('ai_find_issues')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIAssistant;
