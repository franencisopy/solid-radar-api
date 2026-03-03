# SOLID Radar API

Backend Express/TypeScript permanente para SOLID Radar.

## 🚀 Deploy en Render

### 1. Crear cuenta en Render.com
Crea una cuenta gratuita en https://render.com

### 2. Crear nuevo Web Service
1. Dashboard → "New" → "Web Service"
2. Conecta tu repositorio Git o despliega manualmente
3. Configuración:
   - **Name**: `solid-radar-api`
   - **Environment**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Plan**: Free (o pagado según necesidades)

### 3. Variables de entorno
En Render dashboard → Environment:
```
TRELLO_API_KEY=d6b31cafbd9730ec46a90a70b5f64c02
TRELLO_TOKEN=ATTAad4a68887be523539dcad35dae8aaf138fc899276d2125e896100003cd014477A6995C3E
TRELLO_BOARD_ID=bLwpZQZX
ALLOWED_ORIGINS=*
PORT=3000
```

### 4. Deploy
Click "Create Web Service" y esperar el deploy (~2-3 minutos).

Tu URL pública será algo como:
```
https://solid-radar-api.onrender.com
```

## ✅ Verificación Post-Deploy

```bash
# Health check
curl https://solid-radar-api.onrender.com/health

# Trello sync
curl https://solid-radar-api.onrender.com/api/trello-sync

# Projects accepted
curl https://solid-radar-api.onrender.com/api/projects-accepted
```

## 📦 Desarrollo Local

```bash
# Install dependencies
npm install

# Development with hot reload
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## 📋 Endpoints

- `GET /health` → Health check
- `GET /api/trello-sync` → Collaborators data
- `GET /api/projects-accepted` → Accepted projects

Todos devuelven formato:
```json
{
  "ok": true,
  "data": { ... }
}
```

O en caso de error:
```json
{
  "ok": false,
  "error": "ERROR_CODE",
  "message": "Error description",
  "details": "..."
}
```

## 🔧 Alternativas de Deploy

### Railway
1. https://railway.app → New Project
2. Deploy from GitHub
3. Add environment variables
4. Deploy

### Fly.io
```bash
fly launch
fly secrets set TRELLO_API_KEY=...
fly deploy
```

### DigitalOcean App Platform
1. Create App → GitHub
2. Configure environment
3. Deploy
