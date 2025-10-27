# FHE-based Decentralized Job Marketplace

In an era where privacy and security in hiring are paramount, our project serves as a decentralized job marketplace, fully powered by **Zama's Fully Homomorphic Encryption technology**. Harnessing this cutting-edge technology ensures that job seekers' resumes and salary expectations, as well as employers' job requirements, remain securely encrypted and private throughout the matching process.

## The Challenge

Navigating the job market often involves sensitive information that candidates wish to keep confidential. Traditional platforms expose resumes and expectations to potential employers and competitors, risking privacy breaches and unwanted scrutiny. This creates a significant barrier for job seekers, especially those currently employed who fear repercussions if their job hunt becomes known.

## The FHE Solution

Our solution leverages **Zama's Fully Homomorphic Encryption (FHE)** capabilities to transform how job seekers and employers interact. Using **Zama's open-source libraries**, such as **Concrete**, we secure candidates' personal information and protect the integrity of job postings. Through a sophisticated matching algorithm that operates on encrypted data, only successful matches will reveal the identities of the candidates and the hiring companies to each other. This revolutionary approach ensures confidentiality and empowers users to engage openly without fear of exposure.

## Core Functionalities

- **Encrypted Resumes and Job Postings:** All data is encrypted using FHE, ensuring complete privacy.
- **Confidential Matching Algorithm:** Only the matched parties are informed of their potential fit, preserving anonymity.
- **User-Friendly Candidate Management System:** A seamless interface for managing job listings and candidate applications.
- **Privacy Assurance for Job Seekers:** Protects candidates from current employers discovering their job search.

## Technology Stack

- **Zama FHE SDK**: For confidential computing and data protection.
- **Node.js**: JavaScript runtime for building scalable network applications.
- **Hardhat/Foundry**: Development environments for smart contracts.
- **Solidity**: Programming language for Ethereum smart contracts.

## Directory Structure

Here's the essential layout of our project files:

```
/FHE-based-Decentralized-Job-Marketplace
│
├── contracts
│   └── JobBoard_FHE.sol
├── src
│   ├── index.js
│   └── matchingAlgorithm.js
├── tests
│   └── jobBoard.test.js
├── package.json
└── README.md
```

## Installation Instructions

To set up your development environment, follow these steps:

1. Ensure you have **Node.js** and **npm** installed on your machine.
2. Navigate to the project folder and run the following command to install dependencies:

   ```bash
   npm install
   ```

This command will fetch all necessary libraries, including Zama FHE libraries, allowing you to build and run our project.

## Build and Run

After successfully installing the dependencies, you can compile and test the smart contracts using the following commands:

```bash
# Compile the smart contracts
npx hardhat compile

# Run the tests
npx hardhat test

# Start the application
node src/index.js
```

These commands will help you ensure that everything is functioning as intended and showcase the power of our FHE-based job marketplace.

## Acknowledgements

This project is made possible due to the innovative work done by the Zama team and their open-source tools, which facilitate the creation of confidential blockchain applications. We are grateful for their pioneering efforts in making privacy-preserving solutions available to developers and organizations worldwide.

---

Together, let’s redefine the job marketplace by prioritizing security and privacy for both job seekers and employers! 🌟
