data "aws_iam_policy_document" "ec2_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "dev_instance" {
  name               = "${var.project_name}-${var.environment}-ec2-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume.json

  tags = {
    Name = "${var.project_name}-${var.environment}-ec2-role"
  }
}

# SSM Session Manager + inventory — least privilege for remote admin without SSH.
resource "aws_iam_role_policy_attachment" "ssm_core" {
  role       = aws_iam_role.dev_instance.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

# CloudWatch agent optional metrics
resource "aws_iam_role_policy_attachment" "cloudwatch_agent" {
  role       = aws_iam_role.dev_instance.name
  policy_arn = "arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy"
}

data "aws_iam_policy_document" "dev_instance_extra" {
  # Allow reading own instance tags / describing self for bootstrap scripts
  statement {
    sid = "DescribeSelf"
    actions = [
      "ec2:DescribeTags",
      "ec2:DescribeInstances",
      "ec2:DescribeVolumes"
    ]
    resources = ["*"]
  }

  # Explicit deny patterns documented in security assessment — no RDS/S3 prod access here.
}

resource "aws_iam_role_policy" "dev_instance_extra" {
  name   = "${var.project_name}-${var.environment}-ec2-extra"
  role   = aws_iam_role.dev_instance.id
  policy = data.aws_iam_policy_document.dev_instance_extra.json
}

resource "aws_iam_instance_profile" "dev_instance" {
  name = "${var.project_name}-${var.environment}-ec2-profile"
  role = aws_iam_role.dev_instance.name
}

# Scheduler role for start/stop
data "aws_iam_policy_document" "scheduler_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "instance_scheduler" {
  count              = var.enable_schedules ? 1 : 0
  name               = "${var.project_name}-${var.environment}-ec2-scheduler"
  assume_role_policy = data.aws_iam_policy_document.scheduler_assume.json
}

data "aws_iam_policy_document" "instance_scheduler" {
  count = var.enable_schedules ? 1 : 0

  statement {
    actions = [
      "ec2:StartInstances",
      "ec2:StopInstances",
      "ec2:DescribeInstances"
    ]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "ec2:ResourceTag/Workstream"
      values   = ["aws-1-dev"]
    }
  }
}

resource "aws_iam_role_policy" "instance_scheduler" {
  count  = var.enable_schedules ? 1 : 0
  name   = "${var.project_name}-${var.environment}-ec2-scheduler-policy"
  role   = aws_iam_role.instance_scheduler[0].id
  policy = data.aws_iam_policy_document.instance_scheduler[0].json
}