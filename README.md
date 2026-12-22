# HomeSync

A digital platform for managing and analyzing family responsibilities. It tracks physical
chores ("the doing") and mental load ("the thinking": planning, remembering, organizing,
coordinating), then shows how the work is shared.

**Team:** Budayeva Mariya (Team Lead, Backend) · Tursungali Diara (ML/AI, DevOps-QA) · Lyubeznova Nika (Frontend)

| Part | Stack | Folder |
|---|---|---|
| Frontend | React 18, Vite, React Router, lucide-react icons, plain CSS (design tokens from Figma) | `frontend/` |
| Backend | Node.js, Express, Mongoose, JWT auth, zod validation | `backend/` |
| Database | MongoDB | — |
| ML | Python, FastAPI, scikit-learn | `ml/` |
| AI | OpenAI API| `backend/src/ai/`, `backend/src/services/ai.js` · docs: `docs/AI_README.md` |
| Design | Figma (UI/UX and prototype) | `HomeSync.fig` |

---

## Run

You need Node 20+, Python 3.10+ and MongoDB running on `localhost:27017`. Start each part in its own terminal:

```bash
# 1. ML service
cd ml
python -m venv .venv                 # Windows: py -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python train.py                      # prints cross-validated scores
uvicorn app:app --port 8000

# 2. API
cd backend
cp .env.example .env                 # add OPENAI_API_KEY here if you have one
npm install
npm run seed                         # optional demo data
npm run dev                          # http://localhost:5000

# 3. Frontend
cd frontend
npm install
npm run dev                          # http://localhost:5173 (proxies /api to :5000)
```

Open **http://localhost:5173**. With the demo data, log in as `nika.miller@email.com` / `homesync1`
(`anna.miller@…` and `ivan.miller@…` use the same password).



## Android app

The frontend is also packaged as an Android app with [Capacitor](https://capacitorjs.com) (`frontend/android/`).
You need Android Studio and **JDK 21**: Capacitor 7 does not build with older or newer Java. In Android Studio,
set *Settings → Build Tools → Gradle → Gradle JDK* to a JDK 21.

```bash
cd frontend
cp .env.mobile.example .env.mobile   # set VITE_API_URL to the backend the phone can reach
npm run build:mobile                 # builds the site and copies it into the Android project
npm run android                      # opens the project in Android Studio; press Run
```

The backend must be running and reachable from the device: the emulator sees this computer as `10.0.2.2`,
a real phone on the same Wi-Fi needs the computer's IP address. Rebuild with `npm run build:mobile` after
every frontend change.
