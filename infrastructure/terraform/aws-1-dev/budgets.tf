resource "aws_budgets_budget" "dev_monthly" {
  name         = "${var.project_name}-${var.environment}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.monthly_budget_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_filter {
    name = "TagKeyValue"
    values = [
      "user:Workstream$aws-1-dev"
    ]
  }

  # Use a non-sensitive bool for for_each (Terraform forbids sensitive-driven for_each).
  dynamic "notification" {
    for_each = var.enable_budget_email_alerts ? toset(["50", "80", "100"]) : toset([])
    content {
      comparison_operator        = "GREATER_THAN"
      threshold                  = tonumber(notification.value)
      threshold_type             = "PERCENTAGE"
      notification_type          = "ACTUAL"
      subscriber_email_addresses = [var.budget_alert_email]
    }
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-budget"
  }
}