resource "aws_security_group" "dev_instance" {
  name        = "${var.project_name}-${var.environment}-ec2-sg"
  description = "Celeventic AWS-1 dev EC2 — egress only by default; optional SSH; no DB/Redis public ports"
  vpc_id      = aws_vpc.dev.id

  # Outbound: package installs, GitHub, SSM endpoints (via public IP / IGW)
  egress {
    description = "Allow outbound HTTPS/HTTP/DNS for package and Git access"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "${var.project_name}-${var.environment}-ec2-sg"
  }
}

# Optional SSH — disabled unless enable_ssh=true AND allowed_ssh_cidr is set.
# Prefer AWS Systems Manager Session Manager (no inbound SSH required).
resource "aws_security_group_rule" "ssh_optional" {
  count = var.enable_ssh && var.allowed_ssh_cidr != "" ? 1 : 0

  type              = "ingress"
  description       = "Optional operator SSH from allowlisted CIDR only"
  from_port         = 22
  to_port           = 22
  protocol          = "tcp"
  cidr_blocks       = [var.allowed_ssh_cidr]
  security_group_id = aws_security_group.dev_instance.id
}

# Explicit documentation: PostgreSQL (5432) and Redis (6379) must NEVER appear
# as public ingress rules on this security group. They run in Docker on the
# instance and bind to 127.0.0.1 only (see scripts/aws-1/bootstrap-dev-server.sh).