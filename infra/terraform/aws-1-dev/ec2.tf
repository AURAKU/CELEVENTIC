data "aws_ami" "ubuntu_2404" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = [var.ubuntu_ami_name_filter]
  }

  filter {
    name   = "architecture"
    values = ["x86_64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }

  filter {
    name   = "root-device-type"
    values = ["ebs"]
  }

  filter {
    name   = "state"
    values = ["available"]
  }
}

resource "aws_instance" "dev" {
  ami                    = data.aws_ami.ubuntu_2404.id
  instance_type          = var.instance_type
  subnet_id              = aws_subnet.public.id
  vpc_security_group_ids = [aws_security_group.dev_instance.id]
  iam_instance_profile   = aws_iam_instance_profile.dev_instance.name

  # IMDSv2 required — mitigates SSRF credential theft
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
    instance_metadata_tags      = "enabled"
  }

  root_block_device {
    volume_type           = "gp3"
    volume_size           = var.root_volume_gb
    encrypted             = true
    delete_on_termination = false # lifecycle protection for workspace disk

    tags = {
      Name = "${var.project_name}-${var.environment}-root"
    }
  }

  # No user_data secrets. Bootstrap is run interactively via SSM after connect.
  user_data = base64encode(<<-EOT
    #!/bin/bash
    set -euo pipefail
    apt-get update -y
    apt-get install -y amazon-ssm-agent || true
    systemctl enable amazon-ssm-agent || true
    systemctl start amazon-ssm-agent || true
    echo "celeventic-aws-1-dev ready for SSM bootstrap" > /var/tmp/celeventic-aws1-ready
  EOT
  )

  monitoring = true

  # Prevent accidental destroy of the development workstation
  lifecycle {
    prevent_destroy = true
  }

  tags = {
    Name        = "${var.project_name}-${var.environment}-workstation"
    Role        = "remote-development"
    Schedule    = var.enable_schedules ? "weekday-autostop" : "manual"
    PatchGroup  = "celeventic-dev"
  }
}

# Encrypted EBS snapshot schedule via AWS DLM (Data Lifecycle Manager)
resource "aws_dlm_lifecycle_policy" "dev_ebs" {
  description        = "Daily encrypted snapshots for Celeventic AWS-1 root volume"
  execution_role_arn = aws_iam_role.dlm[0].arn
  state              = "ENABLED"

  policy_details {
    resource_types = ["VOLUME"]

    target_tags = {
      Name = "${var.project_name}-${var.environment}-root"
    }

    schedule {
      name = "daily-dev-snapshots"

      create_rule {
        interval      = 24
        interval_unit = "HOURS"
        times         = ["02:00"]
      }

      retain_rule {
        count = 7
      }

      tags_to_add = {
        SnapshotPurpose = "aws-1-dev-backup"
      }

      copy_tags = true
    }
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-dlm"
  }
}

data "aws_iam_policy_document" "dlm_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["dlm.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "dlm" {
  count              = 1
  name               = "${var.project_name}-${var.environment}-dlm"
  assume_role_policy = data.aws_iam_policy_document.dlm_assume.json
}

resource "aws_iam_role_policy_attachment" "dlm" {
  count      = 1
  role       = aws_iam_role.dlm[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSDataLifecycleManagerServiceRole"
}