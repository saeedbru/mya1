output "ecs_log_group_name" {
  description = "ECS log group name"
  value       = aws_cloudwatch_log_group.ecs.name
}

output "alerts_topic_arn" {
  description = "SNS topic ARN for alerts"
  value       = aws_sns_topic.alerts.arn
}

output "high_error_rate_alarm_name" {
  description = "High error rate alarm name"
  value       = aws_cloudwatch_metric_alarm.high_error_rate.alarm_name
}

output "high_latency_alarm_name" {
  description = "High latency alarm name"
  value       = aws_cloudwatch_metric_alarm.high_latency.alarm_name
}
