resource "aws_scheduler_schedule" "stop_weekday" {
  count = var.enable_schedules ? 1 : 0

  name       = "${var.project_name}-${var.environment}-stop"
  group_name = "default"

  flexible_time_window {
    mode = "OFF"
  }

  schedule_expression          = var.schedule_stop_cron
  schedule_expression_timezone = "UTC"

  target {
    arn      = "arn:aws:scheduler:::aws-sdk:ec2:stopInstances"
    role_arn = aws_iam_role.instance_scheduler[0].arn

    input = jsonencode({
      InstanceIds = [aws_instance.dev.id]
    })
  }
}

resource "aws_scheduler_schedule" "start_weekday" {
  count = var.enable_schedules ? 1 : 0

  name       = "${var.project_name}-${var.environment}-start"
  group_name = "default"

  flexible_time_window {
    mode = "OFF"
  }

  schedule_expression          = var.schedule_start_cron
  schedule_expression_timezone = "UTC"

  target {
    arn      = "arn:aws:scheduler:::aws-sdk:ec2:startInstances"
    role_arn = aws_iam_role.instance_scheduler[0].arn

    input = jsonencode({
      InstanceIds = [aws_instance.dev.id]
    })
  }
}