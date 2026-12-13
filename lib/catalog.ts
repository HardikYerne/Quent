/**
 * Technology catalog, grouped into categories (AI & ML has its own set of subcategories). A technology can appear in several categories
 * (e.g. Terraform is in DevOps and Infrastructure as Code); it gets one page and one slug.
 */

/** `group` gathers related categories under one heading in the Library (e.g. all of AI & ML). */
export type Category = { slug: string; name: string; items: string[]; space?: string; group?: string };

export const AI_GROUP = "Artificial Intelligence & ML";
export const CYBER_GROUP = "Cyber Security";
export const SPECIALIZED_GROUP = "Specialized Engineering";
export const QUANT_GROUP = "Quantitative Engineering";

const list = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

export const CATEGORIES: Category[] = [
  {
    slug: "languages",
    name: "Programming Languages",
    items: list(
      "Python, Java, JavaScript, TypeScript, C, C++, C#, Go, Rust, PHP, Ruby, Swift, Kotlin, Dart, R, Scala, Elixir, Erlang, Haskell, Perl, Lua, Julia, Objective-C, Assembly, Solidity, Zig, Nim, Fortran, COBOL, MATLAB",
    ),
  },
  {
    slug: "frontend",
    name: "Frontend Development",
    items: list(
      "React, Next.js, Vue.js, Nuxt.js, Angular, Svelte, SvelteKit, HTML5, CSS3, JavaScript, TypeScript, Tailwind CSS, Bootstrap, Material UI, Ant Design, Chakra UI, shadcn/ui, Radix UI, Mantine, DaisyUI, Redux, Zustand, MobX, Recoil, Jotai, Three.js, Babylon.js, GSAP, Framer Motion, Vite, Webpack, Turbopack, Parcel, Rollup",
    ),
  },
  {
    slug: "backend",
    name: "Backend Development",
    items: list(
      "Node.js, Express.js, NestJS, Fastify, Hono, Django, Flask, FastAPI, Sanic, Spring Boot, Quarkus, Micronaut, ASP.NET Core, Laravel, Symfony, Ruby on Rails, Gin, Fiber, Echo, Actix Web, Axum, GraphQL, REST API, gRPC, WebSockets, Webhooks",
    ),
  },
  {
    slug: "databases",
    name: "Databases",
    space: "databases",
    items: list(
      "PostgreSQL, MySQL, MariaDB, SQLite, MongoDB, CouchDB, DynamoDB, Firestore, Redis, Valkey, Memcached, Cassandra, ScyllaDB, HBase, Neo4j, ArangoDB, Amazon Neptune, ClickHouse, Snowflake, BigQuery, Redshift, Elasticsearch, OpenSearch, Solr, InfluxDB, TimescaleDB, QuestDB",
    ),
  },
  {
    slug: "devops",
    name: "DevOps & CI/CD",
    space: "cicd",
    items: list(
      "GitHub Actions, GitLab CI/CD, Jenkins, CircleCI, Travis CI, Buildkite, TeamCity, Argo CD, Flux CD, Spinnaker, Tekton, Drone CI, Woodpecker CI, Ansible, Puppet, Chef, SaltStack, Terraform, OpenTofu, Pulumi, Crossplane, SonarQube, Trivy, Snyk, Checkov, Nexus Repository, JFrog Artifactory",
    ),
  },
  {
    slug: "containers",
    name: "Containerization",
    space: "docker",
    items: list("Docker, Docker Compose, Podman, Buildah, Skopeo, containerd, CRI-O, runc, BuildKit, Kaniko, nerdctl, LXC, LXD, Lima, Vagrant"),
  },
  {
    slug: "kubernetes",
    name: "Kubernetes & Orchestration",
    space: "kubernetes",
    items: list(
      "Kubernetes, K3s, K0s, Minikube, Kind, MicroK8s, OpenShift, Rancher, Helm, Kustomize, Istio, Linkerd, Cilium, Calico, Flannel, MetalLB, Argo Workflows, KEDA, Knative",
    ),
  },
  {
    slug: "cloud",
    name: "Cloud Computing",
    space: "cloud",
    items: list(
      "AWS, Microsoft Azure, Google Cloud, Oracle Cloud, IBM Cloud, Alibaba Cloud, DigitalOcean, Cloudflare, Hetzner, AWS EC2, AWS S3, AWS Lambda, AWS ECS, AWS EKS, Azure Functions, Azure Kubernetes Service, Google Cloud Run, Google Cloud Functions, GKE, Firebase, Supabase, Vercel, Netlify",
    ),
  },
  {
    slug: "linux",
    name: "Linux & Operating Systems",
    space: "linux",
    items: list(
      "Ubuntu, Debian, Fedora, Arch Linux, Alpine Linux, Red Hat Enterprise Linux, Rocky Linux, AlmaLinux, Kali Linux, Windows Server, FreeBSD, OpenBSD, Android, macOS, Bash, Zsh, Fish, PowerShell, systemd, cron, SSH, Nginx, System Administration",
    ),
  },
  {
    slug: "networking",
    name: "Networking",
    space: "networking",
    items: list(
      "TCP/IP, UDP, HTTP, HTTPS, DNS, DHCP, SSH, FTP, SFTP, SMTP, IMAP, WebSockets, MQTT, AMQP, QUIC, HTTP/2, HTTP/3, TLS, IPsec, WireGuard, BGP, OSPF, VLAN, NAT, VPN",
    ),
  },
  {
    slug: "system-design",
    name: "System Design & Distributed Systems",
    space: "system-design",
    items: list(
      "Microservices, Monolithic Architecture, Event-Driven Architecture, Serverless, CQRS, Event Sourcing, Saga Pattern, Distributed Transactions, Message Queues, Load Balancing, Sharding, Replication, Consistent Hashing, CAP Theorem, Consensus Algorithms, Raft, Paxos, Circuit Breakers",
    ),
  },
  {
    slug: "ai-ml",
    name: "AI Frameworks & Libraries",
    space: "ai-ml",
    group: AI_GROUP,
    items: list(
      "PyTorch, TensorFlow, Keras, JAX, Scikit-learn, XGBoost, LightGBM, CatBoost, Hugging Face Transformers, Diffusers, Hugging Face Datasets, ONNX, ONNX Runtime, TensorRT, OpenVINO, MLflow, Kubeflow, DVC, Weights & Biases, LangChain, LangGraph, LlamaIndex, Ollama, vLLM, llama.cpp, SGLang, OpenAI APIs, Hugging Face Hub",
    ),
  },
  {
    slug: "llm",
    name: "LLM & GenAI Techniques",
    group: AI_GROUP,
    items: list(
      "RAG, MCP, Agentic AI, Fine-Tuning, LoRA, QLoRA, PEFT, RLHF, DPO, Prompt Engineering, Tokenization, Embeddings, Vector Search, Semantic Search, Model Quantization, Speculative Decoding, LLM Evaluation, Guardrails, AI Agents, Tool Calling",
    ),
  },
  {
    slug: "ai-fundamentals",
    name: "AI Fundamentals",
    group: AI_GROUP,
    items: list(
      "Artificial Intelligence, Narrow AI, General AI, Symbolic AI, Rule-Based Systems, Expert Systems, Knowledge Representation, Search Algorithms, Heuristic Search, A* Search, Minimax Algorithm, Constraint Satisfaction, Fuzzy Logic, Evolutionary Algorithms, Genetic Algorithms, Swarm Intelligence, Bayesian Networks, Markov Decision Processes, Planning Algorithms, Knowledge Graphs",
    ),
  },
  {
    slug: "machine-learning",
    name: "Machine Learning",
    group: AI_GROUP,
    items: list(
      "Supervised Learning, Unsupervised Learning, Semi-Supervised Learning, Self-Supervised Learning, Reinforcement Learning, Classification, Regression, Clustering, Decision Trees, Random Forest, Gradient Boosting, XGBoost, LightGBM, CatBoost, Support Vector Machines, K-Nearest Neighbors, Naive Bayes, K-Means, DBSCAN, PCA, Feature Engineering, Feature Selection, Model Evaluation, Hyperparameter Tuning, Cross Validation",
    ),
  },
  {
    slug: "deep-learning",
    name: "Deep Learning",
    group: AI_GROUP,
    items: list(
      "Artificial Neural Networks, Perceptrons, Multilayer Perceptrons, Feedforward Networks, Backpropagation, Gradient Descent, CNN, RNN, LSTM, GRU, Autoencoders, Variational Autoencoders, GANs, Diffusion Models, Graph Neural Networks, Spiking Neural Networks, Attention Mechanism, Self-Attention, Multi-Head Attention, Transfer Learning, Knowledge Distillation, Neural Architecture Search",
    ),
  },
  {
    slug: "nlp",
    name: "Natural Language Processing",
    group: AI_GROUP,
    items: list(
      "Tokenization, Stemming, Lemmatization, Stop Word Removal, Part-of-Speech Tagging, Named Entity Recognition, Text Classification, Sentiment Analysis, Text Summarization, Machine Translation, Question Answering, Semantic Analysis, Word Embeddings, Word2Vec, GloVe, FastText, TF-IDF, Sequence-to-Sequence Models, Language Modeling, Text Generation, Dependency Parsing, Coreference Resolution",
    ),
  },
  {
    slug: "llms",
    name: "LLMs & Transformers",
    group: AI_GROUP,
    items: list(
      "Large Language Models, Small Language Models, Transformer Architecture, Encoder Architecture, Decoder Architecture, Encoder-Decoder Architecture, GPT Architecture, BERT Architecture, T5 Architecture, LLaMA Architecture, Mistral Architecture, Mixture of Experts, Tokenizers, BPE Tokenization, SentencePiece, Context Windows, Positional Encoding, Rotary Position Embeddings, KV Cache, FlashAttention, Speculative Decoding, Model Quantization, GGUF, AWQ, GPTQ, Model Distillation, Model Serving, Inference Optimization",
    ),
  },
  {
    slug: "generative-ai",
    name: "Generative AI",
    group: AI_GROUP,
    items: list(
      "Generative AI Fundamentals, Text Generation, Image Generation, Video Generation, Audio Generation, Speech Synthesis, Text-to-Speech, Speech-to-Text, Image-to-Image, Text-to-Image, Text-to-Video, Multimodal AI, Diffusion Models, Stable Diffusion, FLUX, GANs, VAEs, ControlNet, LoRA, QLoRA, Prompt Engineering, Negative Prompting, Fine-Tuning, Model Merging",
    ),
  },
  {
    slug: "rag",
    name: "RAG – Retrieval-Augmented Generation",
    group: AI_GROUP,
    items: list(
      "RAG Fundamentals, Naive RAG, Advanced RAG, Modular RAG, Graph RAG, Agentic RAG, Adaptive RAG, Corrective RAG, Hybrid Search, Semantic Search, Keyword Search, Dense Retrieval, Sparse Retrieval, Embedding Models, Vector Databases, Document Chunking, Recursive Chunking, Semantic Chunking, Metadata Filtering, Query Expansion, Query Rewriting, Reranking, Contextual Compression, Retrieval Evaluation, RAGAS, Grounded Generation, Citation Generation",
    ),
  },
  {
    slug: "vector-databases",
    name: "Vector Databases & Embeddings",
    group: AI_GROUP,
    items: list(
      "Vector Embeddings, Text Embeddings, Image Embeddings, Multimodal Embeddings, Qdrant, Pinecone, Weaviate, Milvus, Chroma, FAISS, pgvector, Elasticsearch Vector Search, OpenSearch Vector Search, MongoDB Atlas Vector Search, HNSW, IVF, Product Quantization, Cosine Similarity, Euclidean Distance, Dot Product, Approximate Nearest Neighbor Search",
    ),
  },
  {
    slug: "ai-agents",
    name: "AI Agents & Agentic AI",
    group: AI_GROUP,
    items: list(
      "AI Agents, Agentic AI, Autonomous Agents, Goal-Based Agents, Planning Agents, Tool-Using Agents, Reasoning Agents, Multi-Agent Systems, Multi-Agent Collaboration, Agent Orchestration, Agent Communication, Agent Memory, Short-Term Memory, Long-Term Memory, Episodic Memory, Semantic Memory, Procedural Memory, Reflection, Self-Correction, ReAct Pattern, Plan-and-Execute, Chain of Thought, Tree of Thoughts, Human-in-the-Loop, Agent Evaluation, Agent Observability, Agent Security, Agent Sandboxing",
    ),
  },
  {
    slug: "agent-frameworks",
    name: "Agent Frameworks",
    group: AI_GROUP,
    items: list(
      "LangChain, LangGraph, AutoGen, CrewAI, Semantic Kernel, LlamaIndex, Haystack, Pydantic AI, OpenAI Agents SDK, Google ADK, AWS Strands Agents, Agno, smolagents, Mastra, DSPy, CAMEL-AI, MetaGPT, AutoGPT",
    ),
  },
  {
    slug: "mcp",
    name: "MCP – Model Context Protocol",
    group: AI_GROUP,
    items: list(
      "MCP Fundamentals, MCP Architecture, MCP Host, MCP Client, MCP Server, MCP Tools, MCP Resources, MCP Prompts, MCP Sampling, MCP Roots, MCP Transports, stdio Transport, Streamable HTTP, MCP Lifecycle, MCP Protocol Messages, JSON-RPC, MCP Tool Discovery, MCP Authentication, MCP Authorization, MCP OAuth, MCP Server Development, MCP Client Development, MCP Inspector, MCP Security, MCP Gateway, MCP Server Deployment, MCP Integration with LLMs, MCP Integration with Agent Frameworks",
    ),
  },
  {
    slug: "chatbots",
    name: "AI Chatbots & Conversational AI",
    group: AI_GROUP,
    items: list(
      "Rule-Based Chatbots, Retrieval-Based Chatbots, Generative Chatbots, LLM Chatbots, Conversational AI, Intent Detection, Entity Extraction, Dialogue Management, Conversation Memory, Context Management, Multi-Turn Conversations, Voice Assistants, Multilingual Chatbots, FAQ Chatbots, RAG Chatbots, Agentic Chatbots, Chatbot Evaluation, Response Generation, Streaming Responses, Function Calling, Tool Calling, Guardrails",
    ),
  },
  {
    slug: "fine-tuning",
    name: "Fine-Tuning & Model Training",
    group: AI_GROUP,
    items: list(
      "Pretraining, Continued Pretraining, Supervised Fine-Tuning, Instruction Tuning, Parameter-Efficient Fine-Tuning, LoRA, QLoRA, PEFT, RLHF, DPO, PPO, ORPO, KTO, Reward Models, Preference Optimization, Dataset Preparation, Synthetic Data Generation, Data Curation, Model Checkpointing, Distributed Training, Gradient Accumulation, Mixed Precision Training, FSDP, DeepSpeed, Megatron-LM",
    ),
  },
  {
    slug: "ai-platforms",
    name: "AI Model Ecosystem & Platforms",
    group: AI_GROUP,
    items: list(
      "Hugging Face Hub, Hugging Face Transformers, Hugging Face Datasets, Hugging Face Spaces, Ollama, LM Studio, vLLM, SGLang, llama.cpp, TensorRT-LLM, OpenAI API, Anthropic API, Google Gemini API, Groq API, Together AI, Fireworks AI, Replicate, OpenRouter, LiteLLM, LocalAI",
    ),
  },
  {
    slug: "mlops",
    name: "MLOps & AI Deployment",
    group: AI_GROUP,
    items: list(
      "MLOps, LLMOps, Model Registry, Experiment Tracking, Model Versioning, Model Monitoring, Data Drift, Concept Drift, Model Serving, Model Deployment, Batch Inference, Real-Time Inference, MLflow, Kubeflow, BentoML, KServe, Seldon Core, Ray Serve, Triton Inference Server, TorchServe, DVC, Weights & Biases, Neptune.ai, Evidently AI, Feast",
    ),
  },
  {
    slug: "ai-safety",
    name: "AI Evaluation & Safety",
    group: AI_GROUP,
    items: list(
      "Model Evaluation, LLM Evaluation, Benchmarking, Hallucination Detection, Factuality Evaluation, Toxicity Detection, Bias Detection, Fairness, Explainable AI, SHAP, LIME, Adversarial Testing, Prompt Injection, Jailbreak Detection, Red Teaming, Guardrails, NeMo Guardrails, Guardrails AI, LLM-as-a-Judge, RAGAS, DeepEval, Promptfoo, LangSmith",
    ),
  },
  {
    slug: "computer-vision",
    name: "Computer Vision",
    group: AI_GROUP,
    items: list(
      "Image Classification, Object Detection, Image Segmentation, Semantic Segmentation, Instance Segmentation, Image Recognition, Face Detection, OCR, Pose Estimation, Optical Flow, Image Captioning, Vision Transformers, YOLO, Detectron2, MMDetection, OpenCV, Segment Anything Model, CLIP, DINOv2, Image Super Resolution",
    ),
  },
  {
    slug: "speech-audio",
    name: "Speech & Audio AI",
    group: AI_GROUP,
    items: list(
      "Speech Recognition, Automatic Speech Recognition, Whisper, Deepgram, Speech-to-Text, Text-to-Speech, Voice Cloning, Speaker Diarization, Speaker Recognition, Audio Classification, Audio Embeddings, Music Generation, AudioCraft, TTS Models, Voice Activity Detection, Real-Time Voice Agents",
    ),
  },
  {
    slug: "reinforcement-learning",
    name: "Reinforcement Learning",
    group: AI_GROUP,
    items: list(
      "Q-Learning, Deep Q-Networks, SARSA, Policy Gradient, Actor-Critic, PPO, A2C, A3C, SAC, TD3, DDPG, RLHF, Multi-Agent Reinforcement Learning, Gymnasium, Stable-Baselines3, RLlib, CleanRL",
    ),
  },
  {
    slug: "data-engineering",
    name: "Data Engineering & Big Data",
    items: list(
      "Apache Spark, Hadoop, Kafka, Flink, Airflow, Dagster, Prefect, dbt, Apache Beam, Apache NiFi, Trino, Presto, DuckDB, Apache Iceberg, Delta Lake, Apache Hudi, Debezium, Redpanda, Pulsar",
    ),
  },
  {
    slug: "security",
    name: "Security Tools",
    group: CYBER_GROUP,
    items: list(
      "OWASP, Burp Suite, Metasploit, Nmap, Wireshark, Snort, Suricata, Wazuh, Falco, HashiCorp Vault, Keycloak, OpenSSL, CrowdSec, ZAP, Gitleaks, Semgrep, SAST, DAST, SIEM, IAM, Zero Trust",
    ),
  },
  {
    slug: "security-fundamentals",
    name: "Security Fundamentals",
    group: CYBER_GROUP,
    items: list(
      "CIA Triad, Threat Modeling, Risk Assessment, Defense in Depth, Least Privilege, Zero Trust, Attack Surface, Vulnerabilities, Exploits, Threat Actors, Security Policies, Security Controls, STRIDE, DREAD, MITRE ATT&CK, Cyber Kill Chain, NIST Cybersecurity Framework, CIS Controls, Security Awareness, Secure by Design",
    ),
  },
  {
    slug: "network-security",
    name: "Network Security",
    group: CYBER_GROUP,
    items: list(
      "Firewalls, Next-Generation Firewalls, IDS, IPS, VPN, IPsec, WireGuard, Network Segmentation, DMZ, Network Access Control, 802.1X, DNS Security, DNSSEC, DDoS Protection, Packet Analysis, Wireshark, tcpdump, Zeek, Suricata, Snort, pfSense, Network Monitoring",
    ),
  },
  {
    slug: "web-security",
    name: "Web Application Security",
    group: CYBER_GROUP,
    items: list(
      "OWASP Top 10, SQL Injection, Cross-Site Scripting, CSRF, SSRF, XXE, Insecure Deserialization, Broken Access Control, IDOR, Authentication Flaws, Session Management, Security Headers, Content Security Policy, CORS, Clickjacking, Path Traversal, Command Injection, File Upload Vulnerabilities, Burp Suite, OWASP ZAP, Web Application Firewall",
    ),
  },
  {
    slug: "api-security",
    name: "API Security",
    group: CYBER_GROUP,
    items: list(
      "OWASP API Security Top 10, Broken Object Level Authorization, Broken Authentication, Rate Limiting, API Keys, OAuth 2.0, JWT Security, Mass Assignment, GraphQL Security, Input Validation, API Fuzzing, mTLS, API Discovery, API Penetration Testing, API Gateway Security",
    ),
  },
  {
    slug: "cryptography",
    name: "Cryptography",
    group: CYBER_GROUP,
    items: list(
      "Symmetric Encryption, Asymmetric Encryption, AES, RSA, Elliptic Curve Cryptography, Diffie-Hellman, Hash Functions, SHA-256, HMAC, Digital Signatures, PKI, X.509 Certificates, TLS, TLS Handshake, Key Management, Password Hashing, bcrypt, Argon2, OpenSSL, Post-Quantum Cryptography, Homomorphic Encryption, Zero-Knowledge Proofs",
    ),
  },
  {
    slug: "iam",
    name: "Identity & Access Management",
    group: CYBER_GROUP,
    items: list(
      "Authentication, Authorization, OAuth 2.0, OpenID Connect, SAML, LDAP, Multi-Factor Authentication, Single Sign-On, Active Directory, Kerberos, JWT, PKCE, SCIM, Identity Federation, RBAC, ABAC, ReBAC, Policy-Based Access Control, Open Policy Agent, Privileged Access Management, Passwordless Authentication, Passkeys, FIDO2, WebAuthn, Okta, Auth0, Keycloak, Microsoft Entra ID, AWS IAM, Ping Identity, Identity Governance, Customer Identity and Access Management",
    ),
  },
  {
    slug: "ethical-hacking",
    name: "Ethical Hacking & Penetration Testing",
    group: CYBER_GROUP,
    items: list(
      "Ethical Hacking, Penetration Testing, Reconnaissance, OSINT, Scanning and Enumeration, Vulnerability Scanning, Exploitation, Privilege Escalation, Lateral Movement, Post-Exploitation, Password Cracking, Social Engineering, Wireless Hacking, Nmap, Metasploit, Kali Linux, Hydra, John the Ripper, Hashcat, Nessus, OpenVAS, Pentest Reporting",
    ),
  },
  {
    slug: "red-team",
    name: "Red Teaming & Offensive Security",
    group: CYBER_GROUP,
    items: list(
      "Red Teaming, Adversary Emulation, Purple Teaming, Command and Control, Cobalt Strike, Sliver, Phishing Simulation, Initial Access, Persistence, Data Exfiltration, Atomic Red Team, MITRE Caldera, BloodHound, Mimikatz, Physical Security Testing, Bug Bounty, HackerOne, Bugcrowd, Responsible Disclosure",
    ),
  },
  {
    slug: "blue-team",
    name: "Blue Team & Security Operations",
    group: CYBER_GROUP,
    items: list(
      "Blue Teaming, Security Operations Center, SIEM, SOAR, EDR, XDR, Threat Hunting, Threat Intelligence, Log Analysis, Detection Engineering, Sigma Rules, YARA Rules, Splunk, Microsoft Sentinel, Elastic Security, Wazuh, CrowdStrike Falcon, Security Monitoring, Alert Triage, MITRE D3FEND",
    ),
  },
  {
    slug: "incident-response",
    name: "Incident Response & Digital Forensics",
    group: CYBER_GROUP,
    items: list(
      "Incident Response, Incident Response Plan, NIST Incident Response Lifecycle, Containment, Eradication, Recovery, Digital Forensics, Disk Forensics, Memory Forensics, Network Forensics, Mobile Forensics, Chain of Custody, Volatility, Autopsy, FTK Imager, Timeline Analysis, Root Cause Analysis, Post-Incident Review, Ransomware Response, Business Continuity, Disaster Recovery",
    ),
  },
  {
    slug: "malware-analysis",
    name: "Malware Analysis & Reverse Engineering",
    group: CYBER_GROUP,
    items: list(
      "Malware Analysis, Static Analysis, Dynamic Analysis, Sandboxing, Reverse Engineering, Disassembly, Decompilation, Ghidra, IDA Pro, x64dbg, Radare2, Binary Ninja, Ransomware, Trojans, Rootkits, Botnets, Indicators of Compromise, Packers and Obfuscation, Exploit Development, Buffer Overflow, Return-Oriented Programming",
    ),
  },
  {
    slug: "cloud-security",
    name: "Cloud Security",
    group: CYBER_GROUP,
    items: list(
      "Cloud Security Fundamentals, Shared Responsibility Model, CSPM, CWPP, CNAPP, CASB, Cloud IAM, AWS IAM, AWS GuardDuty, AWS Security Hub, Microsoft Defender for Cloud, Google Security Command Center, Cloud Misconfigurations, Secrets Management, HashiCorp Vault, Key Management Service, Cloud Logging, Prowler, ScoutSuite, Multi-Cloud Security",
    ),
  },
  {
    slug: "devsecops",
    name: "DevSecOps & Supply Chain Security",
    group: CYBER_GROUP,
    items: list(
      "DevSecOps, Shift-Left Security, SAST, DAST, IAST, Software Composition Analysis, Secret Scanning, Software Supply Chain Security, SBOM, SLSA, Sigstore, Container Image Scanning, Kubernetes Security, Pod Security Standards, Network Policies, Runtime Security, Falco, Trivy, Snyk, Checkov, Semgrep, SonarQube, Gitleaks, Dependabot, OPA Gatekeeper, Kyverno",
    ),
  },
  {
    slug: "endpoint-security",
    name: "Endpoint & OS Security",
    group: CYBER_GROUP,
    items: list(
      "Endpoint Security, Antivirus, Host-Based Firewalls, Patch Management, System Hardening, CIS Benchmarks, Windows Security, Linux Hardening, SELinux, AppArmor, macOS Security, BitLocker, Secure Boot, TPM, Application Allowlisting, Group Policy, Sysmon, osquery, Mobile Device Management",
    ),
  },
  {
    slug: "mobile-iot-security",
    name: "Mobile, IoT & OT Security",
    group: CYBER_GROUP,
    items: list(
      "Android Security, iOS Security, OWASP Mobile Top 10, Mobile App Pentesting, Frida, MobSF, IoT Security, Firmware Analysis, Embedded Security, Hardware Security, Bluetooth Security, Wi-Fi Security, WPA3, SCADA Security, ICS Security, OT Security, Automotive Security, RFID Security",
    ),
  },
  {
    slug: "grc",
    name: "Governance, Risk & Compliance",
    group: CYBER_GROUP,
    items: list(
      "GRC, Risk Management, Security Governance, Compliance, ISO 27001, SOC 2, PCI DSS, HIPAA, GDPR, NIST SP 800-53, Security Audits, Vendor Risk Management, Security Awareness Training, Policies and Procedures, Business Impact Analysis, Data Classification, Data Loss Prevention, Privacy by Design, Cyber Insurance",
    ),
  },
  {
    slug: "ai-security",
    name: "AI & LLM Security",
    group: CYBER_GROUP,
    items: list(
      "AI Security, Prompt Injection, Jailbreak Detection, Data Poisoning, Model Extraction, Adversarial Examples, Membership Inference, LLM Security, OWASP Top 10 for LLMs, AI Red Teaming, Guardrails, Model Supply Chain Security, Deepfake Detection, AI for Threat Detection",
    ),
  },
  {
    slug: "security-certs",
    name: "Security Certifications",
    group: CYBER_GROUP,
    items: list(
      "CompTIA Security+, CompTIA Network+, CompTIA CySA+, CompTIA PenTest+, CEH, OSCP, OSEP, OSWE, CISSP, CISM, CISA, GIAC GSEC, GIAC GCIH, eJPT, PNPT, CCSP, AWS Certified Security Specialty, Certified Kubernetes Security Specialist",
    ),
  },
  {
    slug: "ctf",
    name: "CTF & Practice Labs",
    group: CYBER_GROUP,
    items: list(
      "Capture the Flag, Jeopardy CTF, Attack-Defense CTF, TryHackMe, Hack The Box, picoCTF, OverTheWire, VulnHub, DVWA, OWASP Juice Shop, PortSwigger Web Security Academy, CyberDefenders, LetsDefend, Security Home Lab",
    ),
  },
  {
    slug: "mobile",
    name: "Mobile Development",
    items: list(
      "Flutter, React Native, Expo, Android SDK, Jetpack Compose, Kotlin Multiplatform, SwiftUI, UIKit, Ionic, Capacitor, NativeScript, .NET MAUI, Xamarin",
    ),
  },
  {
    slug: "testing",
    name: "Testing & Quality Assurance",
    items: list(
      "Jest, Vitest, Mocha, Chai, Playwright, Cypress, Selenium, WebdriverIO, Puppeteer, Appium, Pytest, JUnit, TestNG, Robot Framework, k6, Locust, JMeter, Gatling, Pact, Storybook",
    ),
  },
  {
    slug: "observability",
    name: "Monitoring & Observability",
    items: list(
      "Prometheus, Grafana, Loki, Tempo, Jaeger, OpenTelemetry, Datadog, New Relic, Dynatrace, Zabbix, Nagios, Sentry, ELK Stack, Fluent Bit, Vector, VictoriaMetrics, cAdvisor, Node Exporter",
    ),
  },
  {
    slug: "iac",
    name: "Infrastructure as Code",
    items: list(
      "Terraform, OpenTofu, Pulumi, AWS CDK, AWS CloudFormation, Azure Bicep, Crossplane, Ansible, Packer, Vagrant, Terragrunt, CDK for Terraform",
    ),
  },
  {
    slug: "web3",
    name: "Blockchain & Web3",
    items: list(
      "Ethereum, Solana, Polygon, Hyperledger Fabric, Solidity, Rust, Hardhat, Foundry, Truffle, Web3.js, Ethers.js, IPFS, Filecoin, The Graph, Chainlink, Cosmos SDK",
    ),
  },
  {
    slug: "gamedev",
    name: "Game Development & Graphics",
    items: list("Unity, Unreal Engine, Godot, Bevy, Roblox Studio, Three.js, Babylon.js, Vulkan, OpenGL, WebGPU, DirectX, SDL, Pygame, Blender, WebGL"),
  },
  {
    slug: "embedded",
    name: "Embedded Systems & IoT",
    items: list(
      "Arduino, ESP32, ESP8266, Raspberry Pi, STM32, FreeRTOS, Zephyr, PlatformIO, MQTT, CoAP, Matter, Zigbee, Z-Wave, Modbus, CAN Bus, ROS 2",
    ),
  },
  {
    slug: "architecture",
    name: "Software Architecture & Design",
    items: list(
      "Clean Architecture, Hexagonal Architecture, Domain-Driven Design, SOLID, MVC, MVVM, Repository Pattern, Dependency Injection, Design Patterns, UML, C4 Model, Event Sourcing, API-First Design",
    ),
  },
  {
    slug: "dev-tools",
    name: "Developer Tools",
    items: list(
      "VS Code, IntelliJ IDEA, PyCharm, WebStorm, Neovim, Vim, Emacs, Git, GitHub, GitLab, Bitbucket, Postman, Insomnia, Bruno, Swagger, OpenAPI, Figma, Linear, Jira",
    ),
  },
  {
    slug: "api",
    name: "API & Integration Technologies",
    items: list(
      "REST, GraphQL, gRPC, Protocol Buffers, Apache Thrift, OpenAPI, AsyncAPI, Webhooks, OAuth 2.0, OpenID Connect, SAML, JSON-RPC, XML-RPC, Apache Avro",
    ),
  },
  {
    slug: "search",
    name: "Search & Recommendation Systems",
    items: list("Elasticsearch, OpenSearch, Meilisearch, Typesense, Algolia, Vespa, Qdrant, Milvus, Weaviate, Chroma, FAISS, Pinecone, pgvector, Annoy, HNSW"),
  },
  {
    slug: "design",
    name: "UI/UX & Design Systems",
    items: list(
      "Figma, Penpot, Sketch, Adobe XD, Framer, Storybook, Design Tokens, Radix UI, Material Design, Ant Design, Fluent UI, Carbon Design System, Bootstrap, Tailwind CSS",
    ),
  },
  {
    slug: "automation",
    name: "Automation & Workflow",
    items: list("n8n, Zapier, Make, Temporal, Camunda, Airflow, Windmill, Kestra, Apache NiFi, Node-RED, Prefect, Dagster, Rundeck"),
  },
  {
    slug: "dsa",
    name: "Data Structures & Algorithms",
    items: list(
      "Arrays & Hashing, Prefix Sum, Two Pointers, Sliding Window, Fast & Slow Pointers, Linked List Reversal, Stack, Monotonic Stack, Binary Search, Binary Search on Answer, Merge Intervals, Cyclic Sort, Binary Tree DFS, Binary Tree BFS, Binary Search Tree, Heap & Top K, Two Heaps & K-way Merge, Backtracking, Graph DFS & BFS, Topological Sort, Union Find, Shortest Path & MST, Trie, Greedy, 1D Dynamic Programming, 2D Grid Dynamic Programming, Knapsack DP, DP on Strings, DP on Stocks, Interval DP, Bit Manipulation, Math & Geometry, Data Structure Design",
    ),
  },
  {
    slug: "quant-fundamentals",
    name: "Quant Finance Fundamentals",
    group: QUANT_GROUP,
    items: list(
      "Financial Markets, Asset Classes, Equities, Fixed Income, Foreign Exchange, Commodities, Cryptocurrency Markets, Market Microstructure, Order Books, Order Types, Bid-Ask Spread, Liquidity, Market Making, Arbitrage, Efficient Market Hypothesis, Time Value of Money, Yield Curves, Modern Portfolio Theory, Capital Asset Pricing Model, Factor Models",
    ),
  },
  {
    slug: "quant-math",
    name: "Mathematics for Quants",
    group: QUANT_GROUP,
    items: list(
      "Probability Theory, Stochastic Processes, Stochastic Calculus, Brownian Motion, Ito's Lemma, Martingales, Random Walks, Markov Chains, Measure Theory, Linear Algebra, Partial Differential Equations, Numerical Methods, Monte Carlo Methods, Finite Difference Methods, Optimization Methods, Convex Optimization",
    ),
  },
  {
    slug: "quant-stats",
    name: "Statistics & Econometrics",
    group: QUANT_GROUP,
    items: list(
      "Time Series Analysis, Stationarity, ARIMA, GARCH, Cointegration, Regression Analysis, Hypothesis Testing, Maximum Likelihood Estimation, Bayesian Statistics, Kalman Filters, Hidden Markov Models, Principal Component Analysis, Volatility Modeling, Correlation Analysis, Bootstrapping",
    ),
  },
  {
    slug: "derivatives",
    name: "Derivatives & Pricing",
    group: QUANT_GROUP,
    items: list(
      "Options, Futures, Forwards, Swaps, Black-Scholes Model, Binomial Options Pricing, Greeks, Implied Volatility, Volatility Surface, Local Volatility, Stochastic Volatility, Heston Model, Exotic Options, Interest Rate Models, Hull-White Model, Fixed Income Pricing, Credit Derivatives",
    ),
  },
  {
    slug: "algo-trading",
    name: "Algorithmic Trading",
    group: QUANT_GROUP,
    items: list(
      "Algorithmic Trading, Trading Strategies, Alpha Research, Signal Generation, Statistical Arbitrage, Pairs Trading, Mean Reversion, Momentum Trading, Trend Following, Market Making, High-Frequency Trading, Execution Algorithms, TWAP, VWAP, Smart Order Routing, Backtesting, Walk-Forward Analysis, Transaction Cost Analysis, Slippage, Paper Trading",
    ),
  },
  {
    slug: "quant-risk",
    name: "Risk & Portfolio Management",
    group: QUANT_GROUP,
    items: list(
      "Risk Management, Value at Risk, Expected Shortfall, Stress Testing, Scenario Analysis, Market Risk, Credit Risk, Liquidity Risk, Counterparty Risk, Portfolio Optimization, Mean-Variance Optimization, Black-Litterman Model, Risk Parity, Kelly Criterion, Sharpe Ratio, Drawdown Analysis, Performance Attribution, Hedging Strategies",
    ),
  },
  {
    slug: "quant-ml",
    name: "Machine Learning for Finance",
    group: QUANT_GROUP,
    items: list(
      "Financial Machine Learning, Feature Engineering for Finance, Alternative Data, Sentiment Analysis for Finance, NLP for Finance, Deep Learning for Time Series, LSTM, Transformers for Time Series, Gradient Boosting, Reinforcement Learning for Trading, Regime Detection, Meta-Labeling, Backtest Overfitting, Purged Cross Validation",
    ),
  },
  {
    slug: "quant-tools",
    name: "Quant Tools & Libraries",
    group: QUANT_GROUP,
    items: list(
      "Python, NumPy, Pandas, Polars, SciPy, Statsmodels, QuantLib, Zipline, Backtrader, vectorbt, QuantConnect, LEAN Engine, PyPortfolioOpt, Riskfolio-Lib, TA-Lib, Jupyter, R, MATLAB, kdb+, q",
    ),
  },
  {
    slug: "trading-systems",
    name: "Trading Systems & Infrastructure",
    group: QUANT_GROUP,
    items: list(
      "Low-Latency Systems, C++, Rust, Kernel Bypass, DPDK, FPGA, Market Data Feeds, FIX Protocol, ITCH Protocol, Order Management Systems, Execution Management Systems, Exchange Connectivity, Co-location, Event-Driven Architecture, Time-Series Databases, kdb+, Interactive Brokers API, Alpaca API, Bloomberg API",
    ),
  },
  {
    slug: "quantum-computing",
    name: "Quantum Computing",
    group: SPECIALIZED_GROUP,
    items: list(
      "Qubits, Superposition, Entanglement, Quantum Gates, Quantum Circuits, Quantum Measurement, Bloch Sphere, Qiskit, Cirq, PennyLane, Q#, Amazon Braket, Quantum Algorithms, Grover's Algorithm, Shor's Algorithm, Quantum Fourier Transform, Variational Quantum Eigensolver, QAOA, Quantum Machine Learning, Quantum Error Correction, Quantum Annealing, Quantum Simulators, Post-Quantum Cryptography",
    ),
  },
  {
    slug: "robotics",
    name: "Robotics & Automation",
    group: SPECIALIZED_GROUP,
    items: list(
      "ROS, ROS 2, Robot Operating Systems, Robotic Arms, Motion Planning, Kinematics, Inverse Kinematics, Robot Dynamics, PID Control, SLAM, Localization, Path Planning, MoveIt, Gazebo, Webots, Isaac Sim, Computer Vision for Robotics, Sensor Fusion, LiDAR, Actuators and Motors, Industrial Automation, PLC Programming, Autonomous Vehicles, Drones",
    ),
  },
  {
    slug: "xr",
    name: "AR / VR / XR",
    group: SPECIALIZED_GROUP,
    items: list(
      "Unity XR, Unreal Engine, ARKit, ARCore, OpenXR, WebXR, Meta Quest SDK, Apple visionOS, RealityKit, Vuforia, 8th Wall, A-Frame, Three.js, Spatial Computing, Augmented Reality, Virtual Reality, Mixed Reality, Hand Tracking, Eye Tracking, 3D Interaction Design, Spatial Audio, Photogrammetry",
    ),
  },
  {
    slug: "compilers",
    name: "Compiler Engineering",
    group: SPECIALIZED_GROUP,
    items: list(
      "Compiler Design, Lexical Analysis, Parsing, Abstract Syntax Trees, Semantic Analysis, Type Checking, Intermediate Representation, SSA Form, LLVM, MLIR, GCC, Code Optimization, Register Allocation, Instruction Selection, Code Generation, Linkers and Loaders, Flex, Bison, ANTLR, Tree-sitter, Domain-Specific Languages",
    ),
  },
  {
    slug: "hpc",
    name: "High Performance Computing",
    group: SPECIALIZED_GROUP,
    items: list(
      "CUDA, GPU Computing, MPI, OpenMP, ROCm, OpenCL, SYCL, Triton, NCCL, SIMD, Vectorization, Parallel Algorithms, Cluster Computing, Slurm, InfiniBand, Supercomputing, Performance Profiling, Ray, Dask, Horovod, Apache Arrow, Rust Rayon",
    ),
  },
  {
    slug: "scientific-computing",
    name: "Scientific Computing",
    group: SPECIALIZED_GROUP,
    items: list(
      "NumPy, SciPy, MATLAB, Numerical Methods, Julia, Pandas, SymPy, Jupyter, Linear Algebra, Numerical Integration, Differential Equations, Finite Element Method, Monte Carlo Methods, Optimization Methods, Simulation Modeling, GNU Octave, Mathematica, R, Fortran",
    ),
  },
  {
    slug: "edge-computing",
    name: "Edge Computing",
    group: SPECIALIZED_GROUP,
    items: list(
      "Edge AI, Edge Devices, Edge Deployment, Fog Computing, TensorFlow Lite, ONNX Runtime, NVIDIA Jetson, Coral Edge TPU, AWS IoT Greengrass, Azure IoT Edge, KubeEdge, K3s, Edge Inference, Model Compression, 5G Edge, Content Delivery Networks",
    ),
  },
  {
    slug: "serverless",
    name: "Serverless Computing",
    group: SPECIALIZED_GROUP,
    items: list(
      "AWS Lambda, Cloudflare Workers, Azure Functions, Google Cloud Functions, Google Cloud Run, Vercel Functions, Netlify Functions, Deno Deploy, AWS Step Functions, Amazon API Gateway, Amazon EventBridge, Serverless Framework, AWS SAM, SST, Function as a Service, Cold Starts, Event-Driven Functions, Knative, OpenFaaS",
    ),
  },
  {
    slug: "storage",
    name: "Storage Engineering",
    group: SPECIALIZED_GROUP,
    items: list(
      "Distributed Storage, Object Storage, Ceph, MinIO, Block Storage, File Storage, AWS S3, HDFS, GlusterFS, Longhorn, Rook, ZFS, RAID, NFS, SAN, NAS, Erasure Coding, Data Replication, Backup and Recovery, Storage Tiering",
    ),
  },
  {
    slug: "privacy-engineering",
    name: "Privacy Engineering",
    group: SPECIALIZED_GROUP,
    items: list(
      "Data Privacy, Differential Privacy, Privacy-Preserving Computing, Privacy by Design, Data Anonymization, Pseudonymization, K-Anonymity, Federated Learning, Secure Multi-Party Computation, Homomorphic Encryption, Confidential Computing, Consent Management, Data Minimization, GDPR, CCPA, Privacy Impact Assessment, OpenDP",
    ),
  },
  {
    slug: "geospatial",
    name: "Geospatial Technology",
    group: SPECIALIZED_GROUP,
    items: list(
      "GIS, PostGIS, QGIS, GeoPandas, ArcGIS, GDAL, Shapely, Leaflet, Mapbox, OpenLayers, OpenStreetMap, Remote Sensing, Satellite Imagery, Coordinate Reference Systems, Spatial Indexing, GeoJSON, Raster Analysis, Vector Analysis, Google Earth Engine",
    ),
  },
  {
    slug: "bioinformatics",
    name: "Bioinformatics",
    group: SPECIALIZED_GROUP,
    items: list(
      "Computational Biology, Genomics, Biological Data Analysis, Sequence Alignment, BLAST, Biopython, Bioconductor, Next-Generation Sequencing, Proteomics, Transcriptomics, Phylogenetics, Protein Structure Prediction, AlphaFold, Molecular Dynamics, Single-Cell Analysis, Nextflow, Snakemake, Galaxy",
    ),
  },
  {
    slug: "digital-twin",
    name: "Digital Twin Technology",
    group: SPECIALIZED_GROUP,
    items: list(
      "Digital Twin Architecture, Simulation, IoT Integration, Digital Twins, Azure Digital Twins, AWS IoT TwinMaker, NVIDIA Omniverse, Physics-Based Simulation, Real-Time Data Synchronization, 3D Modeling, Predictive Maintenance, Asset Monitoring, Industry 4.0, Time-Series Data, Sensor Data Processing",
    ),
  },
  {
    slug: "enterprise-software",
    name: "Enterprise Software",
    group: SPECIALIZED_GROUP,
    items: list(
      "ERP, CRM, SAP, Salesforce, Oracle E-Business Suite, Microsoft Dynamics 365, ServiceNow, Workday, Odoo, SAP ABAP, Salesforce Apex, Business Process Management, Enterprise Integration, MuleSoft, Enterprise Service Bus, Low-Code Platforms, Power Platform",
    ),
  },
  {
    slug: "fintech",
    name: "FinTech Engineering",
    group: SPECIALIZED_GROUP,
    items: list(
      "Payment Systems, Banking APIs, Financial Software, Stripe, Razorpay, PayPal, UPI, Open Banking, Plaid, Ledger Systems, Double-Entry Accounting, Payment Gateways, Card Networks, ISO 20022, Fraud Detection, KYC and AML, PCI DSS, Algorithmic Trading, Core Banking Systems, Digital Wallets",
    ),
  },
  {
    slug: "chip-design",
    name: "Hardware & Chip Design",
    group: SPECIALIZED_GROUP,
    items: list(
      "VLSI, FPGA, Verilog, SystemVerilog, VHDL, RTL Design, ASIC Design, Digital Logic Design, Computer Architecture, RISC-V, Chisel, UVM, Functional Verification, Static Timing Analysis, Logic Synthesis, Physical Design, Xilinx Vivado, Intel Quartus, Cadence, Synopsys, High-Level Synthesis",
    ),
  },
  {
    slug: "computer-graphics",
    name: "Computer Graphics",
    group: SPECIALIZED_GROUP,
    items: list(
      "OpenGL, Vulkan, WebGL, Rendering, WebGPU, DirectX, Metal, Shaders, GLSL, HLSL, Rasterization, Ray Tracing, Path Tracing, Physically Based Rendering, Graphics Pipeline, Texture Mapping, Lighting Models, Global Illumination, Computational Geometry, Three.js, Blender",
    ),
  },
  {
    slug: "runtime-systems",
    name: "Compiler & Runtime Systems",
    group: SPECIALIZED_GROUP,
    items: list(
      "JVM, V8, WebAssembly, Garbage Collection, JIT Compilation, Bytecode, Interpreters, Virtual Machines, CLR, GraalVM, LuaJIT, CPython Internals, Wasmtime, WASI, Memory Management, Reference Counting, Runtime Profiling, Ahead-of-Time Compilation",
    ),
  },
  {
    slug: "product-engineering",
    name: "Software Product Engineering",
    group: SPECIALIZED_GROUP,
    items: list(
      "SDLC, Requirements Engineering, Release Engineering, Agile, Scrum, Kanban, Product Management, User Stories, Technical Specifications, Feature Flags, A/B Testing, Semantic Versioning, Release Management, Continuous Delivery, Product Analytics, Technical Debt Management, Code Review, Software Estimation",
    ),
  },
  {
    slug: "emerging",
    name: "Emerging Technologies",
    items: list(
      "Quantum Computing, Qiskit, Cirq, PennyLane, Federated Learning, Edge AI, Confidential Computing, Digital Twins, Spatial Computing, AR, VR, WebAssembly, Neuromorphic Computing, Homomorphic Encryption, Differential Privacy",
    ),
  },
];

export function techSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/\+\+/g, "pp")
    .replace(/#/g, "sharp")
    .replace(/&/g, "and")
    .replace(/\.js\b/g, "js")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export type CatalogTech = { slug: string; name: string; categories: string[] };

/** Every technology once, with all the categories it belongs to. */
export const TECH_INDEX: Map<string, CatalogTech> = (() => {
  const map = new Map<string, CatalogTech>();
  for (const c of CATEGORIES) {
    for (const name of c.items) {
      const slug = techSlug(name);
      const t = map.get(slug);
      if (t) {
        if (!t.categories.includes(c.slug)) t.categories.push(c.slug);
      } else map.set(slug, { slug, name, categories: [c.slug] });
    }
  }
  return map;
})();

export const ALL_TECH: CatalogTech[] = [...TECH_INDEX.values()].sort((a, b) => a.name.localeCompare(b.name));

export function getCategory(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function getCatalogTech(slug: string) {
  return TECH_INDEX.get(slug);
}
