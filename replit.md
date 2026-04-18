# FitAI: AI-Powered Fashion Stylist

## Overview

Full-stack web application that analyzes uploaded photos using ML to provide personalized fashion recommendations.

## Stack

- **Frontend**: React + Vite (TypeScript), Tailwind CSS, shadcn/ui, Framer Motion
- **API Gateway**: Express 5 (TypeScript, port 8080) — proxies ML routes to Python
- **ML Backend**: Python FastAPI (port 8001) — handles image analysis and chat
- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Python version**: 3.11
- **API codegen**: Orval (from OpenAPI spec)

## Architecture

```
Browser → Nginx Proxy (port 80)
    ├── / → FitAI Frontend (port 19587)
    └── /api → Express API Server (port 8080)
                 ├── POST /api/analyze → Python FastAPI (port 8001)
                 ├── POST /api/chat → Python FastAPI (port 8001)
                 └── GET /api/healthz → Express handler
```

## Key Files

- `main.py` — Python FastAPI server with ML pipeline
- `recommendations.csv` — 15,121-row fashion dataset (from Kaggle)
- `requirements.txt` — Python dependencies
- `artifacts/fitai/` — React frontend
- `artifacts/api-server/` — Express API gateway
- `lib/api-spec/openapi.yaml` — API contract (source of truth)
- `lib/api-client-react/` — Generated React Query hooks

## ML Pipeline (main.py)

1. **Background Removal**: `rembg` removes photo background
2. **Feature Extraction**: OpenCV-based `FashionExtractor` class analyzes:
   - Body shape (Hourglass, Rectangle, Triangle, Inverted Triangle, Apple)
   - Torso length (Short, Balanced, Long)
   - Skin tone and undertone (Warm, Cool, Neutral)
   - Eye and hair color estimation
3. **Recommendation**: `RandomForestClassifier` (scikit-learn) trained on `recommendations.csv`
4. **Chat**: Rule-based styling assistant with context-aware responses

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks from OpenAPI spec
- `pnpm --filter @workspace/api-server run dev` — run API gateway
- `pnpm --filter @workspace/fitai run dev` — run frontend
- `python3 main.py` — run Python ML API

## Python Dependencies

- fastapi, uvicorn[standard]
- python-multipart
- opencv-python-headless
- numpy, pandas, scikit-learn
- rembg[cpu] (background removal)

## Frontend Views

1. **Upload State**: Drag-and-drop photo upload with optional height/weight
2. **Loading State**: Animated multi-step progress indicator
3. **Results Dashboard**: Body metrics cards, fashion recommendations, AI chat
