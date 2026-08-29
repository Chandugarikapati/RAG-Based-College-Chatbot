# 🎓 RAG-Based College Information Assistant

> An end-to-end AI-powered College Information Assistant that uses **Retrieval-Augmented Generation (RAG)** to deliver grounded, accurate, and verifiable answers to student inquiries based exclusively on official college documents.

---

## 🌐 Live Deployed Application

- **Frontend Web Application**: Deployed on [Vercel](https://rag-based-college-chatbot-five.vercel.app/)
- **Backend REST API**: [https://college-rag-backend-xio2.onrender.com](https://college-rag-backend-xio2.onrender.com) (Deployed on [Render](https://render.com))

---

## 🌟 Key Features

- **Strict Grounded RAG Architecture**: Answers are generated **only** from retrieved official college document chunks. The system refuses to hallucinate when information is absent.
- **Zero-Setup Local Execution**: Operates out-of-the-box using Node.js & SQLite with built-in semantic vectorization. Supports optional Google Gemini API / OpenAI API keys via `.env`.
- **Automated Document Ingestion Pipeline**: Parses **PDF**, **DOCX**, and **TXT** files while preserving paragraph boundaries, sections, and page metadata.
- **Vector Storage & Cosine Similarity Search**: Intelligent chunking, numerical embedding generation, metadata filtering, and similarity thresholding.
- **Verifiable Source Citations**: Every grounded answer includes expandable source cards detailing the document title, page number, section name, and similarity score.
- **Administrative Portal**: Document management dashboard featuring drag-and-drop file upload, category & department tagging, chunk inspector, and pipeline reprocessing controls.
- **Automated RAG Quality Benchmark Suite**: Built-in test runner measuring retrieval precision, citation validity, and hallucination refusal accuracy.
- **Role-Based Authentication**: Secure JWT auth with dedicated student and administrator permissions.

---

## 🏗️ System Architecture

```mermaid
graph TD
    A[Student / Admin User] -->|Query / Upload| B[React + Vite Frontend]
    B -->|REST API Requests| C[Node.js + Express Backend]
    C -->|Auth / Storage| D[(SQLite Database)]
    C -->|Document Ingestion| E[Text Parser & Chunking Engine]
    E -->|Embedding Generation| F[Vector Embedding Service]
    F -->|Store Chunks & Vectors| D
    C -->|Question Query| G[Similarity Search Engine]
    G -->|Retrieve Top-K Chunks| D
    G -->|Grounded Context| H[LLM Generation Layer]
    H -->|Answer + Citations| B
```

---

## 🚀 Quick Start & Local Execution Instructions

Follow these steps to run the application locally on your machine.

### 1. Prerequisites

Ensure you have **Node.js (v18 or higher)** and **npm** installed:
```bash
node -v
npm -v
```

---

### 2. Installation & Setup

1. **Navigate to project directory**:
   ```bash
   cd RAG-clg-info
   ```

2. **Install all dependencies** (Root, Backend, and Frontend):
   ```bash
   npm run setup
   ```

---

### 3. Environment Configuration

Copy the sample environment file `.env.example` to `.env`:
```bash
cp .env.example .env
```

*(Optional)* If you wish to use Google Gemini API or OpenAI for generation, add your API key to `.env`:
```env
PORT=5001
JWT_SECRET=your_jwt_secret_key_change_in_production
SIMILARITY_THRESHOLD=0.35
TOP_K=5

# Optional API Keys (System works 100% offline out-of-the-box if left blank)
# GEMINI_API_KEY=your_gemini_api_key_here
# OPENAI_API_KEY=your_openai_api_key_here
```

---

### 4. Database Seeding

Populate the SQLite database with default user accounts and official sample college documents (Academic Regulations, Fee Structure, Hostel Rules):
```bash
npm run seed
```

---

### 5. Launch Application

Start both the backend server and Vite frontend concurrently:
```bash
npm run dev
```

- **Frontend Application**: [http://localhost:3000](http://localhost:3000)
- **Backend REST API**: [http://localhost:5001](http://localhost:5001)

---

## 🔑 Demo Account Credentials

Use these pre-configured accounts for instant testing:

| Role | Email | Password | Access Rights |
| :--- | :--- | :--- | :--- |
| **🎓 Student** | `student@college.edu` | `student123` | Conversational Chatbot, Source Citations, Feedback Ratings |
| **🔑 Administrator** | `admin@college.edu` | `admin123` | Document Upload, Metadata Tagging, Chunk Inspector, RAG Evaluator |

*(Note: The login screen also features instant 1-click login buttons for both demo accounts!)*

---

## 🧪 Testing the RAG Pipeline

### Test 1: Grounded Answer & Source Citations
1. Log in as a **Student** (`student@college.edu`).
2. Click the suggested pill or ask:  
   *"What is the annual tuition fee for B.Tech CSE?"*
3. **Result**: The assistant responds with `INR 120,000 per academic year` and provides a clickable **Grounded Source Citation** linking to `Official Fee Structure & Payment Policy 2026-2027`, Page 1, Section 1.

### Test 2: Out-of-Scope / Absence Handling (Hallucination Refusal)
1. Ask the assistant:  
   *"What is the fee for registering a personal supersonic passenger jet on campus?"*
2. **Result**: The assistant recognizes that the knowledge base lacks relevant facts and replies:  
   `"Reliable information about this topic could not be found in the current college knowledge base."`

### Test 3: Document Upload & Live Ingestion (Admin Portal)
1. Log in as **Admin** (`admin@college.edu`).
2. Switch to the **Admin Portal** tab.
3. Upload a new PDF/DOCX/TXT file with category and department tags.
4. Observe the ingestion status move from `Processing` to `Completed`.
5. Click the **Eye icon** to inspect the extracted vector chunks.

### Test 4: Automated RAG Quality Benchmark
1. In the **Admin Portal**, click the **RAG Benchmark** tab.
2. Click **Execute RAG Benchmark Suite**.
3. View real-time accuracy scores for **Retrieval Precision**, **Citation Accuracy**, and **Hallucination Refusal Rate**.

---

## 📁 Repository Structure

```
.
├── package.json               # Root monorepo configuration
├── .env.example               # Environment settings template
├── specs.md                   # Software Requirements Specification
├── README.md                  # Local execution guide
├── server/                    # Node.js + Express Backend API
│   ├── index.js               # Main server entrypoint
│   ├── db/
│   │   ├── database.js        # SQLite database connection & schema
│   │   └── seed.js            # Seeding script for users & documents
│   ├── services/
│   │   ├── document.service.js# Ingestion parser & boundary-aware chunker
│   │   ├── embedding.service.js# Local vectorizer & API embedding service
│   │   ├── rag.service.js     # Vector search, context builder & LLM layer
│   │   └── eval.service.js    # Automated RAG quality evaluation suite
│   ├── routes/
│   │   ├── auth.routes.js     # Login & registration endpoints
│   │   ├── document.routes.js # Upload, reprocess, & chunk inspector routes
│   │   ├── chat.routes.js     # Chat inquiry & feedback endpoints
│   │   └── admin.routes.js    # Analytics & benchmark evaluation routes
│   └── uploads/               # Stored uploaded document files
└── client/                    # Vite + React Frontend Application
    ├── index.html             # HTML entrypoint
    ├── vite.config.js         # Vite configuration with API proxy
    └── src/
        ├── index.css          # Design system & HSL theme
        ├── App.jsx            # Top navbar & tab routing
        └── components/
            ├── AuthModal.jsx      # Authentication modal
            ├── ChatInterface.jsx  # Student RAG chat interface
            ├── AdminDashboard.jsx # Admin document & analytics portal
            └── RagEvaluator.jsx   # RAG benchmark quality runner
```
