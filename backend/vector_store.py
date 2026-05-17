# backend/vector_store.py
import chromadb
import os

# 1. Initialize the ChromaDB client globally
base_dir = os.path.dirname(os.path.abspath(__file__))
db_dir = os.path.join(base_dir, 'chroma_db')

# Ensure the directory exists
os.makedirs(db_dir, exist_ok=True)

try:
    client = chromadb.PersistentClient(path=db_dir)
    # 2. Create or get the collection GLOBALLY
    collection = client.get_or_create_collection(name="course_materials")
except Exception as e:
    print(f"⚠️ Vector DB Warning: Could not initialize ChromaDB locally. Error: {e}")
    collection = None

def init_vector_db():
    """
    This function is called by main.py on startup.
    It checks if the database is empty and fills it with textbook data if needed.
    """
    print("📚 Checking Vector DB status...")
    
    if collection is None:
        print("⚠️ Skipping Vector DB population due to initialization failure.")
        return

    try:
        # Check if collection is empty safely
        doc_count = collection.count()
        
        if doc_count == 0:
            print("📥 Vector DB is empty. Loading textbook data...")
            
            # Sample textbook data
            documents = [
                "Database Normalization: 1NF requires atomic values. 2NF removes partial dependencies. 3NF removes transitive dependencies. BCNF is a stricter version of 3NF.",
                "Operating Systems Deadlocks: A deadlock occurs when processes wait indefinitely for resources. Prevention involves breaking one of the 4 Coffman conditions: Mutual Exclusion, Hold and Wait, No Preemption, Circular Wait.",
                "Java Multithreading: Threads allow concurrent execution. Synchronization prevents data inconsistency. Key methods: start(), run(), sleep(), wait(), notify().",
                "Software Engineering SDLC: Requirements, Design, Implementation, Testing, Deployment, Maintenance. Agile promotes iterative development compared to the strict Waterfall model.",
                "Data Structures Binary Trees: A tree where each node has at most two children. Traversal methods: Inorder (Left, Root, Right), Preorder (Root, Left, Right), Postorder (Left, Right, Root)."
            ]
            
            ids = [f"doc_{i}" for i in range(len(documents))]
            
            collection.add(
                documents=documents,
                ids=ids
            )
            print(f"✅ Loaded {len(documents)} textbook excerpts into Vector DB.")
        else:
            print(f"✅ Vector DB ready. Loaded {doc_count} documents.")
            
    except Exception as e:
        print(f"⚠️ Error interacting with Vector DB collection: {e}")

def get_study_context(topic: str):
    """ Helper function to query the DB """
    if collection is None:
        return {"documents": [], "metadatas": []}
        
    try:
        results = collection.query(query_texts=[topic], n_results=1)
        return results
    except Exception:
        return {"documents": [], "metadatas": []}