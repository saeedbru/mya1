output "uploads_bucket_id" {
  description = "ID of the uploads bucket"
  value       = aws_s3_bucket.uploads.id
}

output "uploads_bucket_arn" {
  description = "ARN of the uploads bucket"
  value       = aws_s3_bucket.uploads.arn
}

output "uploads_bucket_regional_domain_name" {
  description = "Regional domain name of the uploads bucket"
  value       = aws_s3_bucket.uploads.bucket_regional_domain_name
}

output "uploads_bucket_domain_name" {
  description = "Domain name of the uploads bucket"
  value       = aws_s3_bucket.uploads.bucket_domain_name
}

output "cloudfront_distribution_id" {
  description = "CloudFront distribution ID"
  value       = var.create_cloudfront_distribution ? aws_cloudfront_distribution.uploads[0].id : ""
}

output "cloudfront_distribution_domain" {
  description = "CloudFront distribution domain name"
  value       = var.create_cloudfront_distribution ? aws_cloudfront_distribution.uploads[0].domain_name : ""
}

output "cloudfront_oac_id" {
  description = "CloudFront OAC ID"
  value       = var.create_cloudfront_oac ? aws_cloudfront_origin_access_control.uploads[0].id : ""
}
