export type PortfolioFilter = "All" | "Gen AI" | "Full-Stack";

export type ArchitectureAccent = "cyan" | "emerald" | "amber" | "violet";

export interface ArchitectureNode {
  id: string;
  label: string;
  role: string;
  accent: ArchitectureAccent;
}

export interface TelemetryMetric {
  label: string;
  value: string;
}

export interface ProjectCaseStudy {
  id: string;
  code: string;
  title: string;
  categoryLabel: string;
  subtitle: string;
  filterGroup: Exclude<PortfolioFilter, "All">;
  thumbnailUrl: string;
  githubUrl?: string;
  liveUrl?: string;
  techStack: string[];
  summary: string;
  highlights: string[];
  architectureNodes: ArchitectureNode[];
  telemetryMetrics: TelemetryMetric[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CertificationItem {
  title: string;
  issuer: string;
  date?: string;
}

export const PROFILE = {
  name: "Gokulraj G",
  handle: "gokul04112003",
  location: "Dindigul, India",
  heroLeftWord: "Python & AI",
  heroRightWord: "Engineer",
  role: "Software, Python & Gen AI Engineer",
  tagline:
    "Engineering deterministic Agentic AI workflows, Generative AI applications, and full-stack software systems.",
  objective:
    "Computer Science and Engineering graduate skilled in Python, full-stack web development (React.js, Node.js, FastAPI), Generative AI, and Agentic AI. Experienced in building REST APIs, database-driven applications, and LangChain/LangGraph workflows. Seeking Software, Python, or AI/Generative AI Engineer roles to solve real-world problems.",
  email: "gokulrajgunashekaran@gmail.com",
  phone: "+91 8072750055",
  github: "https://github.com/gokul04112003",
  linkedin: "https://www.linkedin.com/in/gokul-raj-323a92256/",
  photoUrl: "/images/gokulraj.jpg",
  heroPortraitUrl: "/images/hero-portrait.jpg",
  resumePdfUrl: "/Gokulraj_G_Resume.pdf",
  education: {
    degree: "Bachelor of Engineering – Computer Science and Engineering",
    years: "2022 – 2026",
    institution: "R.V.S. College of Engineering, Dindigul",
    cgpa: "7.90",
  },
} as const;

export const ABOUT_NUMBERS = [
  { value: "5", label: "real engineering projects built", size: "lg" as const },
  { value: "3", label: "Gen AI & ML systems shipped", size: "md" as const },
  { value: "6", label: "verified industry certifications", size: "md" as const },
  { value: "7.90", label: "B.E. CSE academic CGPA", size: "sm" as const },
] as const;

export const WHAT_I_DO = [
  {
    num: "01",
    title: "Agentic & Gen AI",
    desc: "Designing multi-step AI agent workflows with LangChain, LangGraph, Gemini API, RAG, Prompt Engineering, and structured tool calling backed by persistent databases.",
  },
  {
    num: "02",
    title: "Full-Stack Development",
    desc: "Building responsive React.js web interfaces paired with Node.js, Express.js, and FastAPI REST APIs with role-based access control.",
  },
  {
    num: "03",
    title: "Deep Learning & NLP",
    desc: "Developing end-to-end CNN classification pipelines deployed via Gradio alongside NLP text embeddings and cosine-similarity retrieval engines.",
  },
  {
    num: "04",
    title: "Databases & Analytics",
    desc: "Architecting normalized MySQL, MongoDB Atlas, and SQLite schemas with joins, CTEs, subqueries, and window-function KPI reporting.",
  },
] as const;

export const PRINCIPLES = [
  {
    num: "01",
    title: "Proud to ship",
    desc: "I focus on clean architecture, reliable APIs, and end-to-end execution — building AI and full-stack software I am proud to demonstrate.",
  },
  {
    num: "02",
    title: "Trying new things",
    desc: "Whether orchestrating multi-step LangGraph agents or deploying deep learning models with Gradio, I adopt modern tools when they solve real problems cleanly.",
  },
] as const;

export const PROJECTS: ProjectCaseStudy[] = [
  {
    id: "hospital-agent",
    code: "SYS-01",
    title: "Hospital Agent",
    categoryLabel: "Gen AI · LangGraph & Gemini",
    subtitle: "Stateful multi-step clinical scheduling orchestration via Gemini tool calling",
    filterGroup: "Gen AI",
    thumbnailUrl: "/projects/hospital-agent.jpg",
    techStack: ["Python", "FastAPI", "LangGraph", "Gemini API", "SQLite"],
    summary:
      "Agentic AI hospital appointment system using Python, FastAPI, and Gemini API to execute multi-step clinical scheduling workflows safely against persistent SQLite state.",
    highlights: [
      "Developed an Agentic AI-based hospital appointment management system using Python, FastAPI, and the Gemini API.",
      "Orchestrated multi-step agent workflows, state transitions, and structured tool execution using LangGraph.",
      "Implemented doctor search, department search, and doctor availability checking alongside appointment booking, cancellation, and rescheduling.",
      "Integrated SQLite for persistent storage and structured hospital data management.",
    ],
    architectureNodes: [
      { id: "ingress", label: "FastAPI Ingress", role: "Async request & session validation", accent: "cyan" },
      { id: "graph", label: "LangGraph StateGraph", role: "Deterministic multi-step router", accent: "emerald" },
      { id: "gemini", label: "Gemini Tool-Calling", role: "Intent parsing & schema args", accent: "violet" },
      { id: "sqlite", label: "SQLite Ledger", role: "Booking, cancel & reschedule ACID", accent: "amber" },
    ],
    telemetryMetrics: [
      { label: "Orchestrator", value: "LangGraph" },
      { label: "Inference", value: "Gemini API" },
      { label: "Persistence", value: "SQLite" },
    ],
  },
  {
    id: "covid-xray",
    code: "SYS-02",
    title: "COVID-19 X-Ray AI",
    categoryLabel: "Gen AI · Deep Learning & Gradio",
    subtitle: "Deep learning chest radiograph detection pipeline with interactive Gradio inference",
    filterGroup: "Gen AI",
    thumbnailUrl: "/projects/covid-xray.jpg",
    techStack: ["Python", "Deep Learning", "CNN", "Gradio"],
    summary:
      "Deep learning medical imaging pipeline covering chest X-ray preprocessing, convolutional architecture training, evaluation, and interactive Gradio web inference.",
    highlights: [
      "Built a deep learning pipeline for COVID-19 chest X-ray detection, covering preprocessing, CNN training, and evaluation.",
      "Deployed the trained classification model through an interactive Gradio web application for inference.",
    ],
    architectureNodes: [
      { id: "prep", label: "Radiograph Norm", role: "Tensor scaling & augmentation", accent: "cyan" },
      { id: "cnn", label: "CNN Feature Backbone", role: "Spatial lung opacity extraction", accent: "emerald" },
      { id: "eval", label: "Metric Evaluation", role: "Validation & classification head", accent: "amber" },
      { id: "gradio", label: "Gradio Interface", role: "Interactive real-time inference UI", accent: "violet" },
    ],
    telemetryMetrics: [
      { label: "Architecture", value: "CNN" },
      { label: "Interface", value: "Gradio UI" },
      { label: "Category", value: "Gen AI / DL" },
    ],
  },
  {
    id: "movie-recommender",
    code: "SYS-03",
    title: "Vector Cinema",
    categoryLabel: "Gen AI · NLP & Text Embeddings",
    subtitle: "Dense text embedding recommender powered by cosine similarity",
    filterGroup: "Gen AI",
    thumbnailUrl: "/projects/movie-recommender.jpg",
    techStack: ["Python", "NLP", "Text Embeddings", "Cosine Similarity"],
    summary:
      "Semantic recommendation engine encoding movie synopses and user preference profiles into normalized embedding vectors for fast cosine similarity ranking.",
    highlights: [
      "Developed a Movie Recommendation System using NLP and text embeddings to encode movie descriptions and user preferences as numerical vectors.",
      "Applied cosine similarity to recommend relevant movies based on user viewing history and content preferences.",
    ],
    architectureNodes: [
      { id: "corpus", label: "Metadata Tokenizer", role: "Genre, synopsis & preference text", accent: "cyan" },
      { id: "embed", label: "Vector Encoder", role: "Dense semantic representation", accent: "emerald" },
      { id: "cosine", label: "Cosine Index", role: "L2 normalized dot-product scoring", accent: "amber" },
      { id: "rank", label: "Top-K Ranker", role: "History-aware personalized output", accent: "violet" },
    ],
    telemetryMetrics: [
      { label: "Similarity", value: "Cosine" },
      { label: "Representation", value: "Text Vectors" },
      { label: "Pipeline", value: "Python NLP" },
    ],
  },
  {
    id: "department-erb",
    code: "SYS-04",
    title: "Department ERB",
    categoryLabel: "Full-Stack · React, Node & RBAC",
    subtitle: "Multi-role academic records, certificate verification & approval pipeline",
    filterGroup: "Full-Stack",
    thumbnailUrl: "/projects/department-erb.jpg",
    techStack: ["React.js", "Node.js", "REST APIs", "MongoDB Atlas"],
    summary:
      "Full-stack department ERB platform governing student, faculty, certificate, and academic workflows with strict Role-Based Access Control across HOD, Faculty, and Student tiers.",
    highlights: [
      "Built a full-stack department management platform handling student, faculty, certificate, and academic records.",
      "Implemented REST APIs using Node.js and MongoDB Atlas with role-based access control (RBAC) for HOD, Faculty, and Student roles.",
      "Developed certificate upload, approval/rejection, and notification workflows with responsive React.js interfaces supporting search, filtering, pagination, and file preview.",
    ],
    architectureNodes: [
      { id: "react", label: "React.js Console", role: "Search, filter, pagination & preview", accent: "cyan" },
      { id: "node", label: "Node.js REST API", role: "RBAC middleware (HOD/Faculty/Student)", accent: "emerald" },
      { id: "workflow", label: "Approval Pipeline", role: "Certificate verification & alerts", accent: "amber" },
      { id: "mongo", label: "MongoDB Atlas", role: "Academic & certificate document store", accent: "violet" },
    ],
    telemetryMetrics: [
      { label: "Access Tiers", value: "3 RBAC Roles" },
      { label: "Data Store", value: "MongoDB Atlas" },
      { label: "Frontend", value: "React.js" },
    ],
  },
  {
    id: "swiggy-analytics",
    code: "SYS-05",
    title: "Swiggy SQL Engine",
    categoryLabel: "Full-Stack · MySQL & Analytics",
    subtitle: "Normalized 6-table schema & window-function delivery KPI analytics",
    filterGroup: "Full-Stack",
    thumbnailUrl: "/projects/swiggy-analytics.jpg",
    techStack: ["MySQL", "SQL", "Database Design", "Data Analysis"],
    summary:
      "Relational database architecture and analytical SQL engine capturing customers, restaurants, orders, delivery partners, payments, and reviews for KPI telemetry.",
    highlights: [
      "Designed a relational database for customers, restaurants, orders, delivery partners, payments, and reviews.",
      "Built SQL queries using joins, CTEs, subqueries, aggregates, and window functions to evaluate sales and delivery trends.",
      "Created business KPI reports analyzing revenue, customer spending, delivery performance, and customer reviews.",
    ],
    architectureNodes: [
      { id: "erd", label: "3NF Relational Schema", role: "6 core entities & FK integrity", accent: "cyan" },
      { id: "cte", label: "CTEs & Subqueries", role: "Multi-stage cohort aggregation", accent: "emerald" },
      { id: "window", label: "Window Analytics", role: "Rolling revenue & SLA ranking", accent: "amber" },
      { id: "kpi", label: "KPI Reporting", role: "Delivery latency & spend insights", accent: "violet" },
    ],
    telemetryMetrics: [
      { label: "Engine", value: "MySQL" },
      { label: "Core Entities", value: "6 Tables" },
      { label: "Query Depth", value: "CTEs + Windows" },
    ],
  },
];

export const CERTIFICATIONS: CertificationItem[] = [
  {
    title: "Specialization Course in Generative AI",
    issuer: "RVS College of Arts and Science (RVS CAS) & Transform Tech",
  },
  {
    title: "Salesforce Developer",
    issuer: "SmartBridge",
    date: "10/12/2025",
  },
  {
    title: "AI and Green Skills",
    issuer: "Shell–Edunet Foundation",
    date: "10/10/2025",
  },
  {
    title: "Experience Based Project Learning",
    issuer: "IBM",
    date: "08/10/2025",
  },
  {
    title: "Robotic Process Automation (RPA)",
    issuer: "UiPath Community",
    date: "04/10/2025",
  },
  {
    title: "Microsoft Office Essential",
    issuer: "Microsoft",
    date: "30/05/2025",
  },
];
