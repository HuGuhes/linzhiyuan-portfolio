#!/usr/bin/env bash
# 个人作品集网站部署脚本（在服务器上以 root 或有 sudo 权限的用户运行）
# 用法：
#   sudo bash deploy.sh                 # 默认部署到 /var/www/portfolio，使用 Nginx
#   sudo bash deploy.sh -p 8080         # 使用 Python 简单 HTTP 服务，监听 8080
#   sudo bash deploy.sh -d example.com  # 指定域名（仅 Nginx 模式）
set -euo pipefail

SRC_DIR="$(cd "$(dirname "$0")" && pwd)"
WEB_ROOT="/var/www/portfolio"
MODE="nginx"
PORT="8080"
DOMAIN="_"

usage() {
  echo "用法: sudo bash deploy.sh [-m nginx|python] [-p 端口] [-d 域名]"
  echo "  -m  部署模式：nginx（默认）或 python"
  echo "  -p  python 模式监听端口（默认 8080）"
  echo "  -d  nginx 模式的 server_name 域名（默认 _）"
  exit 1
}

while getopts ":m:p:d:h" opt; do
  case $opt in
    m) MODE="$OPTARG" ;;
    p) PORT="$OPTARG" ;;
    d) DOMAIN="$OPTARG" ;;
    h) usage ;;
    *) usage ;;
  esac
done

echo "==> 部署模式: $MODE"
echo "==> 站点目录: $WEB_ROOT"

# 复制站点文件
mkdir -p "$WEB_ROOT"
cp -r "$SRC_DIR"/. "$WEB_ROOT"/
# 避免把部署脚本本身放进 web 根目录
rm -f "$WEB_ROOT/deploy.sh"
chown -R www-data:www-data "$WEB_ROOT" 2>/dev/null || true
chmod -R 755 "$WEB_ROOT"
echo "==> 文件已复制到 $WEB_ROOT"

if [ "$MODE" = "nginx" ]; then
  echo "==> 配置 Nginx"
  if ! command -v nginx >/dev/null 2>&1; then
    echo "未检测到 nginx，请先安装："
    echo "  Ubuntu/Debian: apt update && apt install -y nginx"
    echo "  CentOS/RHEL:   yum install -y nginx"
    exit 1
  fi
  CONF="/etc/nginx/conf.d/portfolio.conf"
  cat > "$CONF" <<EOF
server {
    listen 80;
    server_name $DOMAIN;
    root $WEB_ROOT;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF
  nginx -t && systemctl reload nginx
  echo "==> Nginx 配置完成，重载成功"
  echo "==> 访问: http://${DOMAIN:-服务器IP}/"

elif [ "$MODE" = "python" ]; then
  echo "==> 使用 Python HTTP 服务，端口 $PORT"
  if command -v systemctl >/dev/null 2>&1; then
    SERVICE="/etc/systemd/system/portfolio.service"
    cat > "$SERVICE" <<EOF
[Unit]
Description=Portfolio Static Site
After=network.target

[Service]
Type=simple
WorkingDirectory=$WEB_ROOT
ExecStart=/usr/bin/python3 -m http.server $PORT --bind 0.0.0.0
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
EOF
    systemctl daemon-reload
    systemctl enable --now portfolio
    echo "==> systemd 服务已启动（portfolio），开机自启"
    echo "==> 访问: http://服务器IP:$PORT/"
  else
    echo "==> 前台启动（Ctrl+C 停止）: cd $WEB_ROOT && python3 -m http.server $PORT --bind 0.0.0.0"
    cd "$WEB_ROOT"
    exec python3 -m http.server "$PORT" --bind 0.0.0.0
  fi
else
  echo "未知模式: $MODE"; usage
fi

echo "==> 部署完成"
