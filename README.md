# 个人作品集 · 动态服务器安装包

基于 Node.js 的动态 Web 服务：前端页面 + 真实后端进程 + 动态 API，可部署到 Render 或任意 Linux 服务器。零第三方依赖，仅用 Node 内置模块。

## 目录结构

```
portfolio/
├── index.html              # 首页
├── assets/
│   ├── css/style.css       # 样式
│   └── js/main.js          # 交互脚本
├── server.js               # Node.js 动态服务（静态托管 + API）
├── package.json            # Node 项目清单（npm start）
├── render.yaml             # Render Blueprint 配置（动态 Web Service）
├── deploy.sh               # 一键部署脚本（Nginx / Python 两种模式）
└── README.md               # 本文档
```

## 动态 API

| 端点 | 说明 |
|------|------|
| `GET /api/health` | 健康检查，返回运行状态与运行时长（Render 健康检查用） |
| `GET /api/info` | 服务器信息：Node 版本、平台、主机名、环境、uptime |
| `GET /api/visits` | 访问计数（进程内内存计数，每次调用 +1） |

## 零、部署到 Render（动态 Web Service，免费域名）

Render 提供免费 Web Service，自动分配 `*.onrender.com` 域名并启用 HTTPS。本项目的 `render.yaml` 已按动态服务配置（`runtime: node` + `startCommand: npm start`）。

1. 把本目录提交到 Git 仓库（本项目已推送至 `https://github.com/HuGuhes/linzhiyuan-portfolio`）。
2. 登录 [Render Dashboard](https://dashboard.render.com/) → **New → Blueprint** → 连接该仓库。
3. Render 读取 `render.yaml` 创建动态 Web Service `linzhiyuan-portfolio`，点击 **Deploy Blueprint**。
4. 部署完成后访问：`https://linzhiyuan-portfolio.onrender.com`（名字被占用则自动加后缀）。验证动态接口：`https://linzhiyuan-portfolio.onrender.com/api/info`。

> 注意：Render 免费 Web Service 在 15 分钟无流量后会休眠，首个请求需约 1 分钟唤醒。如需常驻可升级付费套餐（$7/月起）或改用付费静态方案。

如需自定义域名，在站点 Settings → Custom Domains 添加并按提示配置 DNS（Hobby 免费含 2 个自定义域名）。

> 以下内容适用于部署到自己的服务器；用 Render 时无需关心。

## 一、上传到服务器

将本安装包上传到服务器，例如：

```bash
scp portfolio-server-*.tar.gz root@服务器IP:/tmp/
ssh root@服务器IP
mkdir -p /opt/portfolio && tar -xzf /tmp/portfolio-server-*.tar.gz -C /opt/portfolio
cd /opt/portfolio
```

## 二、部署

### 方式 A：Nginx（推荐，适合绑定域名）

前置条件：服务器已安装 Nginx。

```bash
# Ubuntu / Debian
apt update && apt install -y nginx
# CentOS / RHEL
yum install -y nginx
```

部署（把 `example.com` 换成你的域名）：

```bash
sudo bash deploy.sh -m nginx -d example.com
```

脚本会：
1. 把站点文件复制到 `/var/www/portfolio`
2. 写入 `/etc/nginx/conf.d/portfolio.conf`
3. 校验配置并重载 Nginx

访问 `http://example.com/` 验证。

### 方式 B：Python 内置 HTTP 服务（快速预览，无域名/无 Nginx 时）

```bash
sudo bash deploy.sh -m python -p 8080
```

脚本会创建 systemd 服务 `portfolio` 并设为开机自启，访问 `http://服务器IP:8080/`。

常用运维命令：

```bash
systemctl status portfolio     # 查看状态
systemctl restart portfolio    # 重启
journalctl -u portfolio -f     # 查看日志
```

## 三、绑定域名

1. **DNS 解析**：在域名服务商处添加一条 A 记录，将域名（如 `example.com` 或 `www`）指向服务器公网 IP。生效可能需要几分钟到几小时。
2. **Nginx server_name**：用 `-d 你的域名` 重新运行部署脚本即可自动写入配置：

   ```bash
   sudo bash deploy.sh -m nginx -d example.com
   ```

3. 若需同时支持 `example.com` 和 `www.example.com`，编辑 `/etc/nginx/conf.d/portfolio.conf`，将 `server_name` 一行改为：

   ```nginx
   server_name example.com www.example.com;
   ```

   然后 `sudo nginx -t && sudo systemctl reload nginx`。

## 四、启用 HTTPS（免费证书）

域名解析生效后，用 certbot 申请 Let's Encrypt 证书：

```bash
# Ubuntu / Debian
apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d example.com -d www.example.com

# CentOS / RHEL
yum install -y certbot python3-certbot-nginx
sudo certbot --nginx -d example.com -d www.example.com
```

certbot 会自动修改 Nginx 配置并配置证书自动续期。验证：`https://example.com/`。

## 五、防火墙

确保已放行 Web 端口：

```bash
# 使用 ufw
sudo ufw allow 'Nginx Full'
# 或使用 firewalld
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

## 六、更新站点

重新上传安装包并运行部署脚本即可覆盖旧文件：

```bash
cd /opt/portfolio
sudo bash deploy.sh -m nginx -d example.com
```

## 七、卸载

```bash
# Nginx 模式
sudo rm -f /etc/nginx/conf.d/portfolio.conf
sudo rm -rf /var/www/portfolio
sudo systemctl reload nginx

# Python 模式
sudo systemctl stop portfolio
sudo systemctl disable portfolio
sudo rm -f /etc/systemd/system/portfolio.service
sudo systemctl daemon-reload
```
