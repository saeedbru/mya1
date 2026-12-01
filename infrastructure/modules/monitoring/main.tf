locals {
  tags = merge(
    {
      Name        = "a1-${var.environment}"
      Environment = var.environment
      Terraform   = "true"
    },
    var.tags
  )
}

resource "aws_cloudwatch_log_group" "ecs" {
  name              = "/ecs/a1-${var.environment}"
  retention_in_days = 30

  tags = local.tags
}

resource "aws_sns_topic" "alerts" {
  name = "a1-${var.environment}-alerts"

  tags = local.tags
}

resource "aws_sns_topic_subscription" "email_alerts" {
  count     = var.alert_email != "" ? 1 : 0
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

resource "aws_cloudwatch_metric_alarm" "high_error_rate" {
  count = var.create_dashboard_alarms && var.alb_arn_suffix != "" ? 1 : 0

  alarm_name          = "a1-${var.environment}-high-error-rate"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "HTTPCode_Target_5XX_Count"
  namespace           = "AWS/ApplicationELB"
  period              = "60"
  statistic           = "Sum"
  threshold           = var.error_rate_threshold
  alarm_description   = "This metric monitors high error rate"

  dimensions = {
    LoadBalancer = var.alb_arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]

  tags = local.tags
}

resource "aws_cloudwatch_metric_alarm" "high_latency" {
  count = var.create_dashboard_alarms && var.alb_arn_suffix != "" ? 1 : 0

  alarm_name          = "a1-${var.environment}-high-latency"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "TargetResponseTime"
  namespace           = "AWS/ApplicationELB"
  period              = "60"
  statistic           = "Average"
  threshold           = var.latency_threshold
  alarm_description   = "This metric monitors high latency"

  dimensions = {
    LoadBalancer = var.alb_arn_suffix
  }

  alarm_actions = [aws_sns_topic.alerts.arn]

  tags = local.tags
}

resource "aws_cloudwatch_metric_alarm" "high_cpu" {
  count = var.create_dashboard_alarms ? 1 : 0

  alarm_name          = "a1-${var.environment}-high-cpu"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "CPUUtilization"
  namespace           = "AWS/ECS"
  period              = "60"
  statistic           = "Average"
  threshold           = 80
  alarm_description   = "This metric monitors high CPU utilization"

  dimensions = {
    ClusterName = "a1-${var.environment}-cluster"
  }

  alarm_actions = [aws_sns_topic.alerts.arn]

  tags = local.tags
}

resource "aws_cloudwatch_metric_alarm" "high_memory" {
  count = var.create_dashboard_alarms ? 1 : 0

  alarm_name          = "a1-${var.environment}-high-memory"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "2"
  metric_name         = "MemoryUtilization"
  namespace           = "AWS/ECS"
  period              = "60"
  statistic           = "Average"
  threshold           = 80
  alarm_description   = "This metric monitors high memory utilization"

  dimensions = {
    ClusterName = "a1-${var.environment}-cluster"
  }

  alarm_actions = [aws_sns_topic.alerts.arn]

  tags = local.tags
}
