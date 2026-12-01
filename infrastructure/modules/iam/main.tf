locals {
  tags = merge(
    {
      Environment = var.environment
      Terraform   = "true"
    },
    var.tags
  )
}

resource "aws_iam_role" "this" {
  name               = var.iam_role_name
  description        = var.iam_role_description
  assume_role_policy = var.assume_role_policy

  tags = local.tags
}

resource "aws_iam_role_policy_attachment" "managed" {
  for_each = toset(var.policy_arns)

  role       = aws_iam_role.this.name
  policy_arn = each.value
}

resource "aws_iam_role_policy" "inline" {
  for_each = var.inline_policies

  name   = each.key
  role   = aws_iam_role.this.id
  policy = each.value
}
