// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

enum PoStatus {
    Created,
    BuyerConfirmed,
    Verified,
    OpportunityOpen,
    Active,
    RepaidByInvoiceTakeout
}

enum InvoiceStatus {
    Submitted,
    Confirmed,
    Verified,
    Quoted,
    Accepted,
    AssignmentRecorded,
    AwaitingTopUp,
    AcquisitionActive,
    CollectionPartial,
    Settled
}

struct Policy {
    uint256 maxPoSize;
    uint256 maxInvoiceSize;
    uint32 maxTenorDays;
    uint8 minRiskTier;
    uint16 maxPerOpportunityBps;
}

struct CapitalAccount {
    uint256 available;
    uint256 reserved;
    uint256 deployed;
    Policy policy;
}

struct PurchaseOrder {
    string id;
    address supplier;
    address buyer;
    uint256 faceValue;
    uint256 financingRequested;
    address procurementPayee;
    string evidenceHash;
    PoStatus status;
    uint256 fundedAmount;
}

struct Milestone {
    string milestoneType;
    address actor;
    string evidenceHash;
    uint64 timestamp;
}

struct Invoice {
    string id;
    address supplier;
    address debtor;
    string poId; // empty string = direct financing path
    uint256 faceValue;
    uint64 dueDate;
    uint32 durationDays;
    string evidenceHash;
    bool buyerConfirmed;
    bool operatorVerified;
    InvoiceStatus status;
}

struct Quote {
    string invoiceId;
    uint32 originationFeeBps;
    uint32 annualRateBps;
    int32 riskAdjBps;
    uint256 purchasePrice;
    bytes32 quoteHash;
    string nonce;
}

struct Assignment {
    string invoiceId;
    string assignmentDocHash;
    bytes supplierSignature;
    string noticeHash;
    bool buyerAcknowledged;
}

struct Allocation {
    address investor;
    uint256 amount;
}

struct PoPosition {
    string poId;
    Allocation[] allocations;
    uint256 totalDeployed;
    bool repaid;
}

struct InvoicePosition {
    string invoiceId;
    string poPositionId;
    Allocation[] allocations;
    uint256 purchasePrice;
    uint256 partialCollected;
    bool settled;
}

struct AcquisitionRecord {
    string invoiceId;
    string fundingType;
    uint256 purchasePrice;
    uint256 poPrincipalRetired;
    uint256 poFeePaid;
    uint256 supplierResidual;
    uint64 executedAt;
}
