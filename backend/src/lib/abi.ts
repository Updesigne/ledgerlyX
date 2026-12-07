import { parseAbi } from 'viem';

const POLICY = '(uint256 maxPoSize,uint256 maxInvoiceSize,uint32 maxTenorDays,uint8 minRiskTier,uint16 maxPerOpportunityBps)';
const ALLOCATIONS = '(address investor,uint256 amount)[]';

export const coreAbi = parseAbi([
  `constructor(address operator_,address oracle_,address verifier_,address token_)`,
  `function setOperator(address newOperator)`,
  `function setOracle(address newOracle)`,
  `function setVerifier(address newVerifier)`,
  `function setBuyerTier(address buyer,uint8 tier)`,
  `function markBlSeen(string blNumber)`,
  `function pause()`,
  `function unpause()`,
  `function getOperator() view returns (address)`,
  `function getOracle() view returns (address)`,
  `function getCapitalAccount(address investor) view returns ((uint256 available,uint256 reserved,uint256 deployed,${POLICY} policy))`,
  `function getPurchaseOrder(string poId) view returns ((string id,address supplier,address buyer,uint256 faceValue,uint256 financingRequested,address procurementPayee,string evidenceHash,uint8 status,uint256 fundedAmount))`,
  `function getInvoice(string invoiceId) view returns ((string id,address supplier,address debtor,string poId,uint256 faceValue,uint64 dueDate,uint32 durationDays,string evidenceHash,bool buyerConfirmed,bool operatorVerified,uint8 status))`,
  `function getQuote(string invoiceId) view returns ((string invoiceId,uint32 originationFeeBps,uint32 annualRateBps,int32 riskAdjBps,uint256 purchasePrice,bytes32 quoteHash,string nonce))`,
  `function getAssignment(string invoiceId) view returns ((string invoiceId,string assignmentDocHash,bytes supplierSignature,string noticeHash,bool buyerAcknowledged))`,
  `function getInvoicePosition(string invoiceId) view returns ((string invoiceId,string poPositionId,${ALLOCATIONS} allocations,uint256 purchasePrice,uint256 partialCollected,bool settled))`,
  `function getPoPosition(string poId) view returns ((string poId,${ALLOCATIONS} allocations,uint256 totalDeployed,bool repaid))`,
  `function getAcquisitionRecord(string invoiceId) view returns ((string invoiceId,string fundingType,uint256 purchasePrice,uint256 poPrincipalRetired,uint256 poFeePaid,uint256 supplierResidual,uint64 executedAt))`,
  `function getMilestones(string poId) view returns ((string milestoneType,address actor,string evidenceHash,uint64 timestamp)[])`,
  `function getBuyerTier(address buyer) view returns (uint8)`,
  `function getTopup(string invoiceId) view returns (uint256)`,
  `function getBlSeen(string blNumber) view returns (bool)`,
  `function createCapitalAccount(uint256 amount,${POLICY} policy)`,
  `function depositCapital(uint256 amount)`,
  `function setPolicy(${POLICY} policy)`,
  `function withdraw(uint256 amount)`,
  `function createPurchaseOrder(string id,address buyer,uint256 faceValue,uint256 financingRequested,address procurementPayee,string evidenceHash)`,
  `function confirmPurchaseOrder(string poId)`,
  `function verifyPurchaseOrder(string poId)`,
  `function openPoOpportunity(string poId)`,
  `function fundPoOpportunity(string poId,${ALLOCATIONS} allocations)`,
  `function recordMilestone(string poId,string milestoneType,string evidenceHash)`,
  `function submitInvoice(string id,address debtor,string poId,uint256 faceValue,uint64 dueDate,string evidenceHash)`,
  `function confirmInvoice(string invoiceId)`,
  `function verifyInvoice(string invoiceId)`,
  `function recordQuote(string invoiceId,uint32 originationFeeBps,uint32 annualRateBps,int32 riskAdjBps,uint256 purchasePrice,string nonce,bytes oracleSignature)`,
  `function acceptOffer(string invoiceId,bytes32 quoteHash,string assignmentDocHash,bytes supplierSignature)`,
  `function acknowledgeAssignment(string invoiceId,string noticeHash)`,
  `function recordAssignment(string invoiceId)`,
  `function executeAcquisition(string invoiceId,${ALLOCATIONS} allocations)`,
  `function collect(string invoiceId,uint256 amount)`,
  `function topUp(string invoiceId,uint256 amount)`,
  `event CapitalAccountCreated(address indexed investor,uint256 amount)`,
  `event CapitalDeposited(address indexed investor,uint256 amount)`,
  `event Withdrawn(address indexed investor,uint256 amount)`,
  `event PurchaseOrderCreated(string poId,address indexed supplier,address indexed buyer,uint256 faceValue,uint256 financingRequested)`,
  `event PurchaseOrderBuyerConfirmed(string poId)`,
  `event PurchaseOrderVerified(string poId)`,
  `event PoOpportunityOpen(string poId)`,
  `event PoFunded(string poId,uint256 total)`,
  `event MilestoneRecorded(string poId,string milestoneType,string evidenceHash)`,
  `event InvoiceSubmitted(string invoiceId,address indexed supplier,address indexed debtor,string poId,uint256 faceValue,uint32 durationDays)`,
  `event InvoiceConfirmed(string invoiceId)`,
  `event InvoiceVerified(string invoiceId)`,
  `event QuoteRecorded(string invoiceId,bytes32 quoteHash,uint32 originationFeeBps,uint32 annualRateBps,int32 riskAdjBps,uint256 purchasePrice)`,
  `event OfferAccepted(string invoiceId,string assignmentDocHash)`,
  `event AssignmentAcknowledged(string invoiceId,string noticeHash)`,
  `event AssignmentRecorded(string invoiceId,string assignmentDocHash,string noticeHash)`,
  `event TakeoutShortfall(string invoiceId,uint256 purchasePrice,uint256 topupReceived,uint256 required,uint256 shortfall)`,
  `event AcquisitionExecuted(string invoiceId,string fundingType,uint256 purchasePrice,uint256 topupUsed,uint256 poPrincipalRetired,uint256 poFeePaid,uint256 supplierPayout)`,
  `event CollectionReceived(string invoiceId,address indexed sender,uint256 amount)`,
  `event TopUpReceived(string invoiceId,address indexed sender,uint256 amount)`,
  `event OperatorChanged(address indexed previousOperator,address indexed newOperator)`,
  `event OracleChanged(address indexed previousOracle,address indexed newOracle)`,
  `event VerifierChanged(address indexed previousVerifier,address indexed newVerifier)`,
  `event BuyerTierSet(address indexed buyer,uint8 tier)`,
  `event BlNumberMarked(string blNumber)`,
]);

export const tokenAbi = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address account) view returns (uint256)',
  'function mint(address account,uint256 amount) returns (uint256)',
  'function approve(address spender,uint256 amount) returns (bool)',
  'function transfer(address to,uint256 amount) returns (bool)',
  'function allowance(address owner,address spender) view returns (uint256)',
  'event Transfer(address indexed from,address indexed to,uint256 value)',
]);

export const PO_STATUS = ['Created', 'BuyerConfirmed', 'Verified', 'OpportunityOpen', 'Active', 'RepaidByInvoiceTakeout'] as const;
export const INVOICE_STATUS = [
  'Submitted', 'Confirmed', 'Verified', 'Quoted', 'Accepted', 'AssignmentRecorded',
  'AwaitingTopUp', 'AcquisitionActive', 'CollectionPartial', 'Settled',
] as const;

export const quoteEip712Types = {
  Quote: [
    { name: 'invoiceId', type: 'string' },
    { name: 'originationFeeBps', type: 'uint32' },
    { name: 'annualRateBps', type: 'uint32' },
    { name: 'riskAdjBps', type: 'int32' },
    { name: 'purchasePrice', type: 'uint256' },
    { name: 'nonce', type: 'string' },
  ],
} as const;

export const acceptOfferEip712Types = {
  AcceptOffer: [
    { name: 'invoiceId', type: 'string' },
    { name: 'assignmentDocHash', type: 'string' },
    { name: 'quoteHash', type: 'bytes32' },
  ],
};
