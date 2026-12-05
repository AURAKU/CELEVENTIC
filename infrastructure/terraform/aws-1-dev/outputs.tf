output "region" {
  value = var.aws_region
}

output "vpc_id" {
  value = aws_vpc.dev.id
}

output "instance_id" {
  value = aws_instance.dev.id
}

output "instance_private_ip" {
  value = aws_instance.dev.private_ip
}

output "instance_public_ip" {
  value       = aws_instance.dev.public_ip
  description = "Public IP for egress/SSM only — PostgreSQL/Redis must not bind here."
}

output "security_group_id" {
  value = aws_security_group.dev_instance.id
}

output "ssm_start_session_hint" {
  value = "aws ssm start-session --target ${aws_instance.dev.id} --region ${var.aws_region}"
}

output "monthly_budget_usd" {
  value = var.monthly_budget_usd
}

output "ami_id" {
  value = data.aws_ami.ubuntu_2404.id
}

output "reminder" {
  value = "DO NOT terraform apply without explicit written operator approval. PostgreSQL and Redis run locally on the instance bound to 127.0.0.1 only."
}