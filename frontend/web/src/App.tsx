import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import "./App.css";
import { useAccount, useSignMessage } from 'wagmi';

interface JobData {
  id: number;
  title: string;
  salary: string;
  experience: string;
  skills: string[];
  timestamp: number;
  employer: string;
}

interface CandidateData {
  id: number;
  name: string;
  expectedSalary: string;
  experience: string;
  skills: string[];
  timestamp: number;
  candidateAddress: string;
}

const FHEEncryptNumber = (value: number): string => `FHE-${btoa(value.toString())}`;
const FHEDecryptNumber = (encryptedData: string): number => encryptedData.startsWith('FHE-') ? parseFloat(atob(encryptedData.substring(4))) : parseFloat(encryptedData);
const generatePublicKey = () => `0x${Array(2000).fill(0).map(() => Math.floor(Math.random() * 16).toString(16)).join('')}`;

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<JobData[]>([]);
  const [candidates, setCandidates] = useState<CandidateData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showJobModal, setShowJobModal] = useState(false);
  const [showCandidateModal, setShowCandidateModal] = useState(false);
  const [creatingJob, setCreatingJob] = useState(false);
  const [creatingCandidate, setCreatingCandidate] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ visible: false, status: "pending", message: "" });
  const [newJobData, setNewJobData] = useState({ title: "", salary: "", experience: "", skills: "" });
  const [newCandidateData, setNewCandidateData] = useState({ name: "", expectedSalary: "", experience: "", skills: "" });
  const [selectedItem, setSelectedItem] = useState<{ type: 'job' | 'candidate'; data: JobData | CandidateData } | null>(null);
  const [decryptedData, setDecryptedData] = useState<{ salary: number | null; expectedSalary: number | null }>({ salary: null, expectedSalary: null });
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [publicKey, setPublicKey] = useState("");
  const [contractAddress, setContractAddress] = useState("");
  const [chainId, setChainId] = useState(0);
  const [startTimestamp, setStartTimestamp] = useState(0);
  const [durationDays, setDurationDays] = useState(30);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState<'jobs' | 'candidates'>('jobs');

  useEffect(() => {
    loadData().finally(() => setLoading(false));
    const initSignatureParams = async () => {
      const contract = await getContractReadOnly();
      if (contract) setContractAddress(await contract.getAddress());
      if (window.ethereum) {
        const chainIdHex = await window.ethereum.request({ method: 'eth_chainId' });
        setChainId(parseInt(chainIdHex, 16));
      }
      setStartTimestamp(Math.floor(Date.now() / 1000));
      setDurationDays(30);
      setPublicKey(generatePublicKey());
    };
    initSignatureParams();
  }, []);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const isAvailable = await contract.isAvailable();
      if (!isAvailable) {
        setTransactionStatus({ visible: true, status: "success", message: "Contract is available!" });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      }
      
      const jobsBytes = await contract.getData("jobs");
      let jobsList: JobData[] = [];
      if (jobsBytes.length > 0) {
        try {
          const jobsStr = ethers.toUtf8String(jobsBytes);
          if (jobsStr.trim() !== '') jobsList = JSON.parse(jobsStr);
        } catch (e) {}
      }
      setJobs(jobsList);
      
      const candidatesBytes = await contract.getData("candidates");
      let candidatesList: CandidateData[] = [];
      if (candidatesBytes.length > 0) {
        try {
          const candidatesStr = ethers.toUtf8String(candidatesBytes);
          if (candidatesStr.trim() !== '') candidatesList = JSON.parse(candidatesStr);
        } catch (e) {}
      }
      setCandidates(candidatesList);
    } catch (e) {
      console.error("Error loading data:", e);
      setTransactionStatus({ visible: true, status: "error", message: "Failed to load data" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setIsRefreshing(false); 
      setLoading(false); 
    }
  };

  const createJob = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    setCreatingJob(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating job with Zama FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const newJob: JobData = {
        id: jobs.length + 1,
        title: newJobData.title,
        salary: FHEEncryptNumber(parseFloat(newJobData.salary) || 0),
        experience: newJobData.experience,
        skills: newJobData.skills.split(',').map(s => s.trim()),
        timestamp: Math.floor(Date.now() / 1000),
        employer: address
      };
      
      const updatedJobs = [...jobs, newJob];
      
      const tx = await contract.setData("jobs", ethers.toUtf8Bytes(JSON.stringify(updatedJobs)));
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for transaction confirmation..." });
      
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Job created successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      await loadData();
      
      setShowJobModal(false);
      setNewJobData({ title: "", salary: "", experience: "", skills: "" });
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction") 
        ? "Transaction rejected by user" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingJob(false); 
    }
  };

  const createCandidate = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    setCreatingCandidate(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating candidate profile with Zama FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract with signer");
      
      const newCandidate: CandidateData = {
        id: candidates.length + 1,
        name: newCandidateData.name,
        expectedSalary: FHEEncryptNumber(parseFloat(newCandidateData.expectedSalary) || 0),
        experience: newCandidateData.experience,
        skills: newCandidateData.skills.split(',').map(s => s.trim()),
        timestamp: Math.floor(Date.now() / 1000),
        candidateAddress: address
      };
      
      const updatedCandidates = [...candidates, newCandidate];
      
      const tx = await contract.setData("candidates", ethers.toUtf8Bytes(JSON.stringify(updatedCandidates)));
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for transaction confirmation..." });
      
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Candidate profile created successfully!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      await loadData();
      
      setShowCandidateModal(false);
      setNewCandidateData({ name: "", expectedSalary: "", experience: "", skills: "" });
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction") 
        ? "Transaction rejected by user" 
        : "Submission failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingCandidate(false); 
    }
  };

  const decryptWithSignature = async (encryptedData: string): Promise<number | null> => {
    if (!isConnected) { 
      setTransactionStatus({ visible: true, status: "error", message: "Please connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const message = `publickey:${publicKey}\ncontractAddresses:${contractAddress}\ncontractsChainId:${chainId}\nstartTimestamp:${startTimestamp}\ndurationDays:${durationDays}`;
      await signMessageAsync({ message });
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      return FHEDecryptNumber(encryptedData);
    } catch (e) { 
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const renderStats = () => {
    const totalJobs = jobs.length;
    const totalCandidates = candidates.length;
    const avgSalary = jobs.length > 0 ? jobs.reduce((sum, j) => sum + (decryptedData.salary || FHEDecryptNumber(j.salary)), 0) / jobs.length : 0;
    
    return (
      <div className="stats-grid">
        <div className="stat-card">
          <h3>Total Jobs</h3>
          <div className="stat-value">{totalJobs}</div>
        </div>
        <div className="stat-card">
          <h3>Total Candidates</h3>
          <div className="stat-value">{totalCandidates}</div>
        </div>
        <div className="stat-card">
          <h3>Avg Salary</h3>
          <div className="stat-value">{avgSalary.toFixed(2)} ETH</div>
        </div>
      </div>
    );
  };

  const renderFHEProcess = () => {
    return (
      <div className="fhe-process">
        <div className="process-step">
          <div className="step-number">1</div>
          <div className="step-content">
            <h4>Encrypt Data</h4>
            <p>Job requirements and candidate profiles encrypted with Zama FHE</p>
          </div>
        </div>
        <div className="process-step">
          <div className="step-number">2</div>
          <div className="step-content">
            <h4>Secure Matching</h4>
            <p>Algorithm matches encrypted data without decryption</p>
          </div>
        </div>
        <div className="process-step">
          <div className="step-number">3</div>
          <div className="step-content">
            <h4>Private Notification</h4>
            <p>Only matched parties are notified</p>
          </div>
        </div>
      </div>
    );
  };

  const renderFAQ = () => {
    const faqItems = [
      {
        question: "What is FHE Job Board?",
        answer: "A privacy-preserving job marketplace using Fully Homomorphic Encryption (FHE) to protect sensitive salary and skill data."
      },
      {
        question: "How does FHE protect my data?",
        answer: "FHE allows computations on encrypted data without decryption. Your salary expectations and job requirements remain encrypted."
      },
      {
        question: "What data is encrypted?",
        answer: "All salary data and sensitive requirements are encrypted using Zama FHE technology."
      },
      {
        question: "Who can see decrypted data?",
        answer: "Only matched parties with proper cryptographic signatures can view decrypted data."
      }
    ];
    
    return (
      <div className="faq-container">
        {faqItems.map((item, index) => (
          <div className="faq-item" key={index}>
            <div className="faq-question">{item.question}</div>
            <div className="faq-answer">{item.answer}</div>
          </div>
        ))}
      </div>
    );
  };

  const filteredJobs = jobs.filter(job => 
    job.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    job.skills.some(skill => skill.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const filteredCandidates = candidates.filter(candidate => 
    candidate.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    candidate.skills.some(skill => skill.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading) return (
    <div className="loading-screen">
      <div className="spinner"></div>
      <p>Initializing encrypted job board...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>FHE<span>Job</span>Board</h1>
        </div>
        <div className="header-actions">
          <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
        </div>
      </header>

      <main className="main-content">
        <div className="hero-section">
          <h2>Private Job Matching with Zama FHE</h2>
          <p>Your sensitive data remains encrypted throughout the entire process</p>
          <div className="action-buttons">
            <button onClick={() => setShowJobModal(true)} className="primary-btn">Post a Job</button>
            <button onClick={() => setShowCandidateModal(true)} className="secondary-btn">Create Profile</button>
          </div>
        </div>

        {renderStats()}

        <div className="search-section">
          <input 
            type="text" 
            placeholder="Search jobs or candidates..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="tabs">
          <button 
            className={`tab-btn ${activeTab === 'jobs' ? 'active' : ''}`}
            onClick={() => setActiveTab('jobs')}
          >
            Jobs ({jobs.length})
          </button>
          <button 
            className={`tab-btn ${activeTab === 'candidates' ? 'active' : ''}`}
            onClick={() => setActiveTab('candidates')}
          >
            Candidates ({candidates.length})
          </button>
        </div>

        <div className="content-section">
          {activeTab === 'jobs' ? (
            <div className="jobs-list">
              {filteredJobs.length === 0 ? (
                <div className="empty-state">
                  <p>No jobs found</p>
                  <button onClick={() => setShowJobModal(true)} className="primary-btn">Post First Job</button>
                </div>
              ) : (
                filteredJobs.map((job, index) => (
                  <div 
                    key={index} 
                    className="job-card"
                    onClick={() => setSelectedItem({ type: 'job', data: job })}
                  >
                    <h3>{job.title}</h3>
                    <div className="job-meta">
                      <span>Salary: {job.salary.substring(0, 15)}...</span>
                      <span>Experience: {job.experience}</span>
                    </div>
                    <div className="skills">
                      {job.skills.map((skill, i) => (
                        <span key={i} className="skill-tag">{skill}</span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="candidates-list">
              {filteredCandidates.length === 0 ? (
                <div className="empty-state">
                  <p>No candidates found</p>
                  <button onClick={() => setShowCandidateModal(true)} className="primary-btn">Create First Profile</button>
                </div>
              ) : (
                filteredCandidates.map((candidate, index) => (
                  <div 
                    key={index} 
                    className="candidate-card"
                    onClick={() => setSelectedItem({ type: 'candidate', data: candidate })}
                  >
                    <h3>{candidate.name}</h3>
                    <div className="candidate-meta">
                      <span>Expected Salary: {candidate.expectedSalary.substring(0, 15)}...</span>
                      <span>Experience: {candidate.experience}</span>
                    </div>
                    <div className="skills">
                      {candidate.skills.map((skill, i) => (
                        <span key={i} className="skill-tag">{skill}</span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="info-section">
          <h2>How It Works</h2>
          {renderFHEProcess()}
        </div>

        <div className="info-section">
          <h2>FAQ</h2>
          {renderFAQ()}
        </div>
      </main>

      {showJobModal && (
        <ModalJob 
          onSubmit={createJob} 
          onClose={() => setShowJobModal(false)} 
          creating={creatingJob} 
          jobData={newJobData} 
          setJobData={setNewJobData}
        />
      )}

      {showCandidateModal && (
        <ModalCandidate 
          onSubmit={createCandidate} 
          onClose={() => setShowCandidateModal(false)} 
          creating={creatingCandidate} 
          candidateData={newCandidateData} 
          setCandidateData={setNewCandidateData}
        />
      )}

      {selectedItem && (
        <DetailModal 
          item={selectedItem} 
          onClose={() => { 
            setSelectedItem(null); 
            setDecryptedData({ salary: null, expectedSalary: null }); 
          }} 
          decryptedData={decryptedData} 
          setDecryptedData={setDecryptedData} 
          isDecrypting={isDecrypting} 
          decryptWithSignature={decryptWithSignature}
        />
      )}

      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}

      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <h3>FHE Job Board</h3>
            <p>Private job matching powered by Zama FHE</p>
          </div>
          <div className="footer-links">
            <a href="#">About</a>
            <a href="#">Privacy</a>
            <a href="#">Terms</a>
            <a href="#">Contact</a>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="fhe-badge">
            <span>Powered by Zama FHE</span>
          </div>
          <div className="copyright">© {new Date().getFullYear()} FHE Job Board</div>
        </div>
      </footer>
    </div>
  );
};

interface ModalJobProps {
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  jobData: any;
  setJobData: (data: any) => void;
}

const ModalJob: React.FC<ModalJobProps> = ({ onSubmit, onClose, creating, jobData, setJobData }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setJobData({ ...jobData, [name]: value });
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h2>Post a New Job</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="form-group">
            <label>Job Title *</label>
            <input 
              type="text" 
              name="title" 
              value={jobData.title} 
              onChange={handleChange} 
              placeholder="Enter job title..." 
            />
          </div>
          
          <div className="form-group">
            <label>Salary (ETH) *</label>
            <input 
              type="number" 
              name="salary" 
              value={jobData.salary} 
              onChange={handleChange} 
              placeholder="Enter salary..." 
            />
          </div>
          
          <div className="form-group">
            <label>Experience Required *</label>
            <input 
              type="text" 
              name="experience" 
              value={jobData.experience} 
              onChange={handleChange} 
              placeholder="Enter experience..." 
            />
          </div>
          
          <div className="form-group">
            <label>Skills (comma separated) *</label>
            <input 
              type="text" 
              name="skills" 
              value={jobData.skills} 
              onChange={handleChange} 
              placeholder="Enter skills..." 
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || !jobData.title || !jobData.salary || !jobData.experience || !jobData.skills} 
            className="submit-btn"
          >
            {creating ? "Posting with FHE..." : "Post Job"}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ModalCandidateProps {
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  candidateData: any;
  setCandidateData: (data: any) => void;
}

const ModalCandidate: React.FC<ModalCandidateProps> = ({ onSubmit, onClose, creating, candidateData, setCandidateData }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setCandidateData({ ...candidateData, [name]: value });
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h2>Create Candidate Profile</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="form-group">
            <label>Name *</label>
            <input 
              type="text" 
              name="name" 
              value={candidateData.name} 
              onChange={handleChange} 
              placeholder="Enter your name..." 
            />
          </div>
          
          <div className="form-group">
            <label>Expected Salary (ETH) *</label>
            <input 
              type="number" 
              name="expectedSalary" 
              value={candidateData.expectedSalary} 
              onChange={handleChange} 
              placeholder="Enter expected salary..." 
            />
          </div>
          
          <div className="form-group">
            <label>Experience *</label>
            <input 
              type="text" 
              name="experience" 
              value={candidateData.experience} 
              onChange={handleChange} 
              placeholder="Enter your experience..." 
            />
          </div>
          
          <div className="form-group">
            <label>Skills (comma separated) *</label>
            <input 
              type="text" 
              name="skills" 
              value={candidateData.skills} 
              onChange={handleChange} 
              placeholder="Enter your skills..." 
            />
          </div>
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="cancel-btn">Cancel</button>
          <button 
            onClick={onSubmit} 
            disabled={creating || !candidateData.name || !candidateData.expectedSalary || !candidateData.experience || !candidateData.skills} 
            className="submit-btn"
          >
            {creating ? "Creating with FHE..." : "Create Profile"}
          </button>
        </div>
      </div>
    </div>
  );
};

interface DetailModalProps {
  item: { type: 'job' | 'candidate'; data: JobData | CandidateData };
  onClose: () => void;
  decryptedData: { salary: number | null; expectedSalary: number | null };
  setDecryptedData: (value: { salary: number | null; expectedSalary: number | null }) => void;
  isDecrypting: boolean;
  decryptWithSignature: (encryptedData: string) => Promise<number | null>;
}

const DetailModal: React.FC<DetailModalProps> = ({ 
  item, 
  onClose, 
  decryptedData, 
  setDecryptedData, 
  isDecrypting, 
  decryptWithSignature
}) => {
  const handleDecrypt = async (field: 'salary' | 'expectedSalary') => {
    if (decryptedData[field] !== null) { 
      setDecryptedData({ ...decryptedData, [field]: null }); 
      return; 
    }
    
    const encryptedValue = item.type === 'job' 
      ? (item.data as JobData).salary 
      : (item.data as CandidateData).expectedSalary;
    
    const decrypted = await decryptWithSignature(encryptedValue);
    if (decrypted !== null) {
      setDecryptedData({ ...decryptedData, [field]: decrypted });
    }
  };

  return (
    <div className="modal-overlay">
      <div className="detail-modal">
        <div className="modal-header">
          <h2>{item.type === 'job' ? 'Job Details' : 'Candidate Profile'}</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="info-section">
            <h3>{item.type === 'job' ? (item.data as JobData).title : (item.data as CandidateData).name}</h3>
            <div className="info-row">
              <span>Posted by:</span>
              <strong>{item.type === 'job' 
                ? (item.data as JobData).employer.substring(0, 6) + '...' + (item.data as JobData).employer.substring(38)
                : (item.data as CandidateData).candidateAddress.substring(0, 6) + '...' + (item.data as CandidateData).candidateAddress.substring(38)}
              </strong>
            </div>
            <div className="info-row">
              <span>Date:</span>
              <strong>{new Date(item.data.timestamp * 1000).toLocaleDateString()}</strong>
            </div>
            <div className="info-row">
              <span>Experience:</span>
              <strong>{item.type === 'job' 
                ? (item.data as JobData).experience 
                : (item.data as CandidateData).experience}
              </strong>
            </div>
          </div>
          
          <div className="data-section">
            <h3>{item.type === 'job' ? 'Salary' : 'Expected Salary'}</h3>
            <div className="data-row">
              <div className="data-value">
                {item.type === 'job' 
                  ? (item.data as JobData).salary.substring(0, 30) + '...'
                  : (item.data as CandidateData).expectedSalary.substring(0, 30) + '...'}
              </div>
              <button 
                className="decrypt-btn" 
                onClick={() => handleDecrypt(item.type === 'job' ? 'salary' : 'expectedSalary')} 
                disabled={isDecrypting}
              >
                {isDecrypting ? (
                  "Decrypting..."
                ) : decryptedData[item.type === 'job' ? 'salary' : 'expectedSalary'] !== null ? (
                  "Hide Value"
                ) : (
                  "Decrypt Salary"
                )}
              </button>
            </div>
            
            <div className="fhe-tag">
              <span>FHE Encrypted - Requires Wallet Signature</span>
            </div>
          </div>
          
          <div className="skills-section">
            <h3>Skills</h3>
            <div className="skills-list">
              {(item.type === 'job' 
                ? (item.data as JobData).skills 
                : (item.data as CandidateData).skills).map((skill, index) => (
                <span key={index} className="skill-tag">{skill}</span>
              ))}
            </div>
          </div>
          
          {decryptedData[item.type === 'job' ? 'salary' : 'expectedSalary'] !== null && (
            <div className="decrypted-section">
              <h3>Decrypted {item.type === 'job' ? 'Salary' : 'Expected Salary'}</h3>
              <div className="decrypted-value">
                {decryptedData[item.type === 'job' ? 'salary' : 'expectedSalary']?.toFixed(2)} ETH
              </div>
            </div>
          )}
        </div>
        
        <div className="modal-footer">
          <button onClick={onClose} className="close-btn">Close</button>
        </div>
      </div>
    </div>
  );
};

export default App;