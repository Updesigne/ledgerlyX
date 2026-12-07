// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

import {IMintableToken} from "./interfaces/IMintableToken.sol";
import {QuoteSignatures} from "./libraries/QuoteSignatures.sol";
import {
    AcquisitionRecord,
    Allocation,
    Assignment,
    CapitalAccount,
    Invoice,
    InvoicePosition,
    InvoiceStatus,
    Milestone,
    PoPosition,
    PoStatus,
    Policy,
    PurchaseOrder,
    Quote
} from "./libraries/LedgerlyTypes.sol";

/// @notice X Layer port of the NEAR `ledgerly-core` contract.
/// Business logic, state fields, status transitions and event names mirror the
/// Rust implementation; identity is an EVM address and token amounts are uint256.
contract LedgerlyCore is EIP712, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    uint256 public constant PO_FEE_BPS = 100;
    uint256 public constant MAX_ALLOCATIONS = 50;

    string private constant ERR_OPERATOR_ONLY = "ERR_OPERATOR_ONLY";
    string private constant ERR_SUPPLIER_ONLY = "ERR_SUPPLIER_ONLY";
    string private constant ERR_BUYER_ONLY = "ERR_BUYER_ONLY";
    string private constant ERR_NO_ACCOUNT = "ERR_NO_ACCOUNT";
    string private constant ERR_ACCOUNT_EXISTS = "ERR_ACCOUNT_EXISTS";
    string private constant ERR_INSUFFICIENT = "ERR_INSUFFICIENT";
    string private constant ERR_WRONG_STATUS = "ERR_WRONG_STATUS";
    string private constant ERR_NOT_FOUND = "ERR_NOT_FOUND";
    string private constant ERR_BAD_AMOUNT = "ERR_BAD_AMOUNT";
    string private constant ERR_BAD_SIGNATURE = "ERR_BAD_SIGNATURE";
    string private constant ERR_QUOTE_MISMATCH = "ERR_QUOTE_MISMATCH";

    address public operator;
    address public oracle;
    address public verifier;
    IERC20 public immutable token;

    mapping(address => uint8) public buyerTiers;
    mapping(address => bool) private capitalAccountExists;
    mapping(address => CapitalAccount) private capitalAccounts;
    mapping(string => PurchaseOrder) private purchaseOrders;
    mapping(string => Milestone[]) private poMilestones;
    mapping(string => PoPosition) private poPositions;
    mapping(string => Invoice) private invoices;
    mapping(string => Quote) private quotes;
    mapping(string => Assignment) private assignments;
    mapping(string => InvoicePosition) private invoicePositions;
    mapping(string => AcquisitionRecord) private acquisitionRecords;
    mapping(string => uint256) private invoiceTopups;
    mapping(string => bool) public seenBlNumbers;

    event CapitalAccountCreated(address indexed investor, uint256 amount);
    event CapitalDeposited(address indexed investor, uint256 amount);
    event Withdrawn(address indexed investor, uint256 amount);
    event PurchaseOrderCreated(
        string poId, address indexed supplier, address indexed buyer, uint256 faceValue, uint256 financingRequested
    );
    event PurchaseOrderBuyerConfirmed(string poId);
    event PurchaseOrderVerified(string poId);
    event PoOpportunityOpen(string poId);
    event PoFunded(string poId, uint256 total);
    event MilestoneRecorded(string poId, string milestoneType, string evidenceHash);
    event InvoiceSubmitted(string invoiceId, address indexed supplier, address indexed debtor, string poId, uint256 faceValue, uint32 durationDays);
    event InvoiceConfirmed(string invoiceId);
    event InvoiceVerified(string invoiceId);
    event QuoteRecorded(
        string invoiceId,
        bytes32 quoteHash,
        uint32 originationFeeBps,
        uint32 annualRateBps,
        int32 riskAdjBps,
        uint256 purchasePrice
    );
    event OfferAccepted(string invoiceId, string assignmentDocHash);
    event AssignmentAcknowledged(string invoiceId, string noticeHash);
    event AssignmentRecorded(string invoiceId, string assignmentDocHash, string noticeHash);
    event TakeoutShortfall(string invoiceId, uint256 purchasePrice, uint256 topupReceived, uint256 required, uint256 shortfall);
    event AcquisitionExecuted(
        string invoiceId,
        string fundingType,
        uint256 purchasePrice,
        uint256 topupUsed,
        uint256 poPrincipalRetired,
        uint256 poFeePaid,
        uint256 supplierPayout
    );
    event CollectionReceived(string invoiceId, address indexed sender, uint256 amount);
    event TopUpReceived(string invoiceId, address indexed sender, uint256 amount);
    event OperatorChanged(address indexed previousOperator, address indexed newOperator);
    event OracleChanged(address indexed previousOracle, address indexed newOracle);
    event VerifierChanged(address indexed previousVerifier, address indexed newVerifier);
    event BuyerTierSet(address indexed buyer, uint8 tier);
    event BlNumberMarked(string blNumber);

    modifier onlyOperator() {
        require(msg.sender == operator, ERR_OPERATOR_ONLY);
        _;
    }

    modifier onlyOracle() {
        require(msg.sender == oracle, "ERR_ORACLE_ONLY");
        _;
    }

    modifier onlyVerifier() {
        require(msg.sender == verifier, "ERR_VERIFIER_ONLY");
        _;
    }

    constructor(address operator_, address oracle_, address verifier_, address token_) EIP712("LedgerlyCore", "1") {
        require(operator_ != address(0) && oracle_ != address(0) && verifier_ != address(0) && token_ != address(0), ERR_BAD_AMOUNT);
        operator = operator_;
        oracle = oracle_;
        verifier = verifier_;
        token = IERC20(token_);
    }

    // ---------- Admin ----------

    function setOperator(address newOperator) external onlyOperator {
        require(newOperator != address(0), ERR_BAD_AMOUNT);
        emit OperatorChanged(operator, newOperator);
        operator = newOperator;
    }

    function setOracle(address newOracle) external onlyOperator {
        require(newOracle != address(0), ERR_BAD_AMOUNT);
        emit OracleChanged(oracle, newOracle);
        oracle = newOracle;
    }

    function setVerifier(address newVerifier) external onlyOperator {
        require(newVerifier != address(0), ERR_BAD_AMOUNT);
        emit VerifierChanged(verifier, newVerifier);
        verifier = newVerifier;
    }

    function setBuyerTier(address buyer, uint8 tier) external onlyOperator {
        require(tier <= 2, "Tier must be 0, 1, or 2");
        buyerTiers[buyer] = tier;
        emit BuyerTierSet(buyer, tier);
    }

    function markBlSeen(string calldata blNumber) external onlyVerifier {
        require(bytes(blNumber).length > 0, ERR_BAD_AMOUNT);
        seenBlNumbers[blNumber] = true;
        emit BlNumberMarked(blNumber);
    }

    function pause() external onlyOperator {
        _pause();
    }

    function unpause() external onlyOperator {
        _unpause();
    }

    // ---------- Views ----------

    function getOperator() external view returns (address) {
        return operator;
    }

    function getOracle() external view returns (address) {
        return oracle;
    }

    function getCapitalAccount(address investor) external view returns (CapitalAccount memory) {
        return capitalAccounts[investor];
    }

    function getPurchaseOrder(string calldata poId) external view returns (PurchaseOrder memory) {
        return purchaseOrders[poId];
    }

    function getInvoice(string calldata invoiceId) external view returns (Invoice memory) {
        return invoices[invoiceId];
    }

    function getQuote(string calldata invoiceId) external view returns (Quote memory) {
        return quotes[invoiceId];
    }

    function getAssignment(string calldata invoiceId) external view returns (Assignment memory) {
        return assignments[invoiceId];
    }

    function getInvoicePosition(string calldata invoiceId) external view returns (InvoicePosition memory) {
        InvoicePosition storage stored = invoicePositions[invoiceId];
        return
            InvoicePosition({
                invoiceId: stored.invoiceId,
                poPositionId: stored.poPositionId,
                allocations: stored.allocations,
                purchasePrice: stored.purchasePrice,
                partialCollected: stored.partialCollected,
                settled: stored.settled
            });
    }

    function getPoPosition(string calldata poId) external view returns (PoPosition memory) {
        PoPosition storage stored = poPositions[poId];
        return
            PoPosition({
                poId: stored.poId,
                allocations: stored.allocations,
                totalDeployed: stored.totalDeployed,
                repaid: stored.repaid
            });
    }

    function getAcquisitionRecord(string calldata invoiceId) external view returns (AcquisitionRecord memory) {
        return acquisitionRecords[invoiceId];
    }

    function getMilestones(string calldata poId) external view returns (Milestone[] memory) {
        return poMilestones[poId];
    }

    function getBuyerTier(address buyer) external view returns (uint8) {
        return buyerTiers[buyer];
    }

    function getTopup(string calldata invoiceId) external view returns (uint256) {
        return invoiceTopups[invoiceId];
    }

    function getBlSeen(string calldata blNumber) external view returns (bool) {
        return seenBlNumbers[blNumber];
    }

    // ---------- Capital ----------

    /// @dev Mirrors the NEAR flow: the mock token mints the exact amount to the
    /// core contract, and that amount becomes the caller's available capital.
    function createCapitalAccount(uint256 amount, Policy calldata policy) external whenNotPaused {
        require(!_hasCapitalAccount(msg.sender), ERR_ACCOUNT_EXISTS);
        require(amount > 0, ERR_BAD_AMOUNT);

        uint256 minted = IMintableToken(address(token)).mint(address(this), amount);
        require(minted >= amount, "Mint returned less than requested");

        capitalAccounts[msg.sender] = CapitalAccount({
            available: amount,
            reserved: 0,
            deployed: 0,
            policy: policy
        });
        capitalAccountExists[msg.sender] = true;

        emit CapitalAccountCreated(msg.sender, amount);
    }

    /// @dev Replaces the NEAR `ft_transfer_call` capital deposit router branch.
    function depositCapital(uint256 amount) external nonReentrant whenNotPaused {
        CapitalAccount storage acct = _requireAccount(msg.sender);
        require(amount > 0, ERR_BAD_AMOUNT);
        token.safeTransferFrom(msg.sender, address(this), amount);
        acct.available += amount;
        emit CapitalDeposited(msg.sender, amount);
    }

    function setPolicy(Policy calldata policy) external {
        CapitalAccount storage acct = _requireAccount(msg.sender);
        acct.policy = policy;
    }

    function withdraw(uint256 amount) external nonReentrant {
        CapitalAccount storage acct = _requireAccount(msg.sender);
        require(amount > 0 && acct.available >= amount, ERR_INSUFFICIENT);
        acct.available -= amount;
        token.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    // ---------- Purchase orders ----------

    function createPurchaseOrder(
        string calldata id,
        address buyer,
        uint256 faceValue,
        uint256 financingRequested,
        address procurementPayee,
        string calldata evidenceHash
    ) external whenNotPaused {
        require(bytes(id).length > 0, ERR_BAD_AMOUNT);
        require(_hasPurchaseOrder(id) == false, "PO already exists");
        require(faceValue > 0 && financingRequested > 0, ERR_BAD_AMOUNT);
        require(financingRequested <= faceValue, "Financing > face value");
        require(buyer != address(0) && procurementPayee != address(0), ERR_BAD_AMOUNT);

        purchaseOrders[id] = PurchaseOrder({
            id: id,
            supplier: msg.sender,
            buyer: buyer,
            faceValue: faceValue,
            financingRequested: financingRequested,
            procurementPayee: procurementPayee,
            evidenceHash: evidenceHash,
            status: PoStatus.Created,
            fundedAmount: 0
        });

        emit PurchaseOrderCreated(id, msg.sender, buyer, faceValue, financingRequested);
    }

    function confirmPurchaseOrder(string calldata poId) external whenNotPaused {
        PurchaseOrder storage po = _requirePurchaseOrder(poId);
        require(po.buyer == msg.sender, ERR_BUYER_ONLY);
        require(po.status == PoStatus.Created, ERR_WRONG_STATUS);
        po.status = PoStatus.BuyerConfirmed;
        emit PurchaseOrderBuyerConfirmed(poId);
    }

    function verifyPurchaseOrder(string calldata poId) external onlyOperator {
        PurchaseOrder storage po = _requirePurchaseOrder(poId);
        require(po.status == PoStatus.BuyerConfirmed, ERR_WRONG_STATUS);
        po.status = PoStatus.Verified;
        emit PurchaseOrderVerified(poId);
    }

    function openPoOpportunity(string calldata poId) external onlyOperator {
        PurchaseOrder storage po = _requirePurchaseOrder(poId);
        require(po.status == PoStatus.Verified, ERR_WRONG_STATUS);
        po.status = PoStatus.OpportunityOpen;
        emit PoOpportunityOpen(poId);
    }

    function fundPoOpportunity(string calldata poId, Allocation[] calldata allocations)
        external
        onlyOperator
        nonReentrant
        whenNotPaused
    {
        PurchaseOrder storage po = _requirePurchaseOrder(poId);
        require(po.status == PoStatus.OpportunityOpen, ERR_WRONG_STATUS);
        _validateAllocations(allocations, po.financingRequested, true);

        // The EVM transfer is synchronous; a failure reverts every accounting change.
        token.safeTransfer(po.procurementPayee, po.financingRequested);

        for (uint256 i = 0; i < allocations.length; i++) {
            CapitalAccount storage acct = _requireAccount(allocations[i].investor);
            acct.available -= allocations[i].amount;
            acct.reserved += allocations[i].amount;
        }
        for (uint256 i = 0; i < allocations.length; i++) {
            CapitalAccount storage acct = _requireAccount(allocations[i].investor);
            acct.reserved -= allocations[i].amount;
            acct.deployed += allocations[i].amount;
        }

        po.status = PoStatus.Active;
        po.fundedAmount = po.financingRequested;

        PoPosition storage position = poPositions[poId];
        position.poId = poId;
        position.totalDeployed = po.financingRequested;
        position.repaid = false;
        for (uint256 i = 0; i < allocations.length; i++) {
            position.allocations.push(allocations[i]);
        }

        emit PoFunded(poId, po.financingRequested);
    }

    function recordMilestone(string calldata poId, string calldata milestoneType, string calldata evidenceHash)
        external
        whenNotPaused
    {
        PurchaseOrder storage po = _requirePurchaseOrder(poId);
        require(msg.sender == po.supplier || msg.sender == po.buyer || msg.sender == operator, "Not authorized for milestone");
        require(po.status == PoStatus.Active, ERR_WRONG_STATUS);
        poMilestones[poId].push(
            Milestone({milestoneType: milestoneType, actor: msg.sender, evidenceHash: evidenceHash, timestamp: uint64(block.timestamp)})
        );
        emit MilestoneRecorded(poId, milestoneType, evidenceHash);
    }

    // ---------- Invoices ----------

    function submitInvoice(
        string calldata id,
        address debtor,
        string calldata poId,
        uint256 faceValue,
        uint64 dueDate,
        string calldata evidenceHash
    ) external whenNotPaused {
        require(bytes(id).length > 0, ERR_BAD_AMOUNT);
        require(_hasInvoice(id) == false, "Invoice exists");
        require(faceValue > 0, ERR_BAD_AMOUNT);
        require(dueDate > block.timestamp, "Due date must be in future");
        uint256 durationDays = (uint256(dueDate) - block.timestamp) / 86_400;
        require(durationDays <= 365, "Max tenor 365 days");
        require(debtor != address(0), ERR_BAD_AMOUNT);

        bool hasPo = bytes(poId).length > 0;
        if (hasPo) {
            PurchaseOrder storage po = _requirePurchaseOrder(poId);
            require(po.supplier == msg.sender, ERR_SUPPLIER_ONLY);
            require(po.status == PoStatus.Active, "PO not active");
            require(po.buyer == debtor, "Debtor must be PO buyer");
        }

        invoices[id] = Invoice({
            id: id,
            supplier: msg.sender,
            debtor: debtor,
            poId: hasPo ? poId : "",
            faceValue: faceValue,
            dueDate: dueDate,
            durationDays: uint32(durationDays),
            evidenceHash: evidenceHash,
            buyerConfirmed: false,
            operatorVerified: false,
            status: InvoiceStatus.Submitted
        });

        emit InvoiceSubmitted(id, msg.sender, debtor, hasPo ? poId : "", faceValue, uint32(durationDays));
    }

    function confirmInvoice(string calldata invoiceId) external whenNotPaused {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(invoice.debtor == msg.sender, ERR_BUYER_ONLY);
        require(invoice.status == InvoiceStatus.Submitted, ERR_WRONG_STATUS);
        invoice.buyerConfirmed = true;
        invoice.status = InvoiceStatus.Confirmed;
        emit InvoiceConfirmed(invoiceId);
    }

    function verifyInvoice(string calldata invoiceId) external onlyOperator {
        Invoice storage invoice = _requireInvoice(invoiceId);
        if (bytes(invoice.poId).length > 0) {
            require(invoice.status == InvoiceStatus.Submitted, ERR_WRONG_STATUS);
        } else {
            require(invoice.status == InvoiceStatus.Confirmed, "Invoice must be buyer-confirmed first");
        }
        invoice.operatorVerified = true;
        invoice.status = InvoiceStatus.Verified;
        emit InvoiceVerified(invoiceId);
    }

    function recordQuote(
        string calldata invoiceId,
        uint32 originationFeeBps,
        uint32 annualRateBps,
        int32 riskAdjBps,
        uint256 purchasePrice,
        string calldata nonce,
        bytes calldata oracleSignature
    ) external onlyOperator {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(invoice.status == InvoiceStatus.Verified, ERR_WRONG_STATUS);
        require(purchasePrice > 0 && purchasePrice < invoice.faceValue, ERR_BAD_AMOUNT);

        QuoteSignatures.QuoteFields memory fields = QuoteSignatures.QuoteFields({
            invoiceId: invoiceId,
            originationFeeBps: originationFeeBps,
            annualRateBps: annualRateBps,
            riskAdjBps: riskAdjBps,
            purchasePrice: purchasePrice,
            nonce: nonce
        });
        bytes32 quoteHash = _hashTypedDataV4(QuoteSignatures.hashQuote(fields));
        require(ECDSA.recover(quoteHash, oracleSignature) == oracle, ERR_BAD_SIGNATURE);

        quotes[invoiceId] = Quote({
            invoiceId: invoiceId,
            originationFeeBps: originationFeeBps,
            annualRateBps: annualRateBps,
            riskAdjBps: riskAdjBps,
            purchasePrice: purchasePrice,
            quoteHash: quoteHash,
            nonce: nonce
        });
        invoice.status = InvoiceStatus.Quoted;

        emit QuoteRecorded(invoiceId, quoteHash, originationFeeBps, annualRateBps, riskAdjBps, purchasePrice);
    }

    function acceptOffer(
        string calldata invoiceId,
        bytes32 quoteHash,
        string calldata assignmentDocHash,
        bytes calldata supplierSignature
    ) external whenNotPaused {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(invoice.supplier == msg.sender, ERR_SUPPLIER_ONLY);
        require(invoice.status == InvoiceStatus.Quoted, ERR_WRONG_STATUS);

        Quote storage quote = quotes[invoiceId];
        require(quote.quoteHash == quoteHash, ERR_QUOTE_MISMATCH);

        bytes32 digest = _hashTypedDataV4(QuoteSignatures.hashAcceptOffer(invoiceId, assignmentDocHash, quoteHash));
        require(ECDSA.recover(digest, supplierSignature) == msg.sender, ERR_BAD_SIGNATURE);

        assignments[invoiceId] = Assignment({
            invoiceId: invoiceId,
            assignmentDocHash: assignmentDocHash,
            supplierSignature: supplierSignature,
            noticeHash: "",
            buyerAcknowledged: false
        });
        invoice.status = InvoiceStatus.Accepted;
        emit OfferAccepted(invoiceId, assignmentDocHash);
    }

    function acknowledgeAssignment(string calldata invoiceId, string calldata noticeHash) external whenNotPaused {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(invoice.debtor == msg.sender, ERR_BUYER_ONLY);
        require(invoice.status == InvoiceStatus.Accepted, ERR_WRONG_STATUS);
        Assignment storage assignment = assignments[invoiceId];
        require(bytes(assignment.invoiceId).length > 0, ERR_NOT_FOUND);
        assignment.noticeHash = noticeHash;
        assignment.buyerAcknowledged = true;
        emit AssignmentAcknowledged(invoiceId, noticeHash);
    }

    function recordAssignment(string calldata invoiceId) external onlyOperator {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(invoice.status == InvoiceStatus.Accepted, ERR_WRONG_STATUS);
        Assignment storage assignment = assignments[invoiceId];
        require(bytes(assignment.invoiceId).length > 0 && assignment.buyerAcknowledged, "Buyer must acknowledge notice first");
        invoice.status = InvoiceStatus.AssignmentRecorded;
        emit AssignmentRecorded(invoiceId, assignment.assignmentDocHash, assignment.noticeHash);
    }

    // ---------- Acquisition and collection ----------

    function executeAcquisition(string calldata invoiceId, Allocation[] calldata allocations)
        external
        onlyOperator
        nonReentrant
        whenNotPaused
    {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(
            invoice.status == InvoiceStatus.AssignmentRecorded || invoice.status == InvoiceStatus.AwaitingTopUp,
            ERR_WRONG_STATUS
        );

        Quote storage quote = quotes[invoiceId];
        require(bytes(quote.invoiceId).length > 0, ERR_NOT_FOUND);
        uint256 purchasePrice = quote.purchasePrice;
        _validateAllocations(allocations, purchasePrice, false);

        uint256 poPrincipal;
        uint256 poFee;
        uint256 totalTakeout;
        string memory fundingType;
        bool hasPo = bytes(invoice.poId).length > 0;
        if (hasPo) {
            PurchaseOrder storage po = _requirePurchaseOrder(invoice.poId);
            require(po.status == PoStatus.Active, "PO must be Active");
            poPrincipal = po.financingRequested;
            poFee = (poPrincipal * PO_FEE_BPS) / 10_000;
            totalTakeout = poPrincipal + poFee;
            fundingType = "po_takeout";
        } else {
            fundingType = "direct";
        }

        uint256 topup = invoiceTopups[invoiceId];
        uint256 effectivePrice = purchasePrice + topup;
        if (effectivePrice < totalTakeout) {
            invoice.status = InvoiceStatus.AwaitingTopUp;
            emit TakeoutShortfall(invoiceId, purchasePrice, topup, totalTakeout, totalTakeout - effectivePrice);
            return;
        }

        for (uint256 i = 0; i < allocations.length; i++) {
            CapitalAccount storage acct = _requireAccount(allocations[i].investor);
            require(acct.available >= allocations[i].amount, ERR_INSUFFICIENT);
            acct.available -= allocations[i].amount;
            acct.reserved += allocations[i].amount;
        }
        for (uint256 i = 0; i < allocations.length; i++) {
            CapitalAccount storage acct = _requireAccount(allocations[i].investor);
            acct.reserved -= allocations[i].amount;
            acct.deployed += allocations[i].amount;
        }

        if (hasPo) {
            PoPosition storage poPosition = poPositions[invoice.poId];
            uint256 totalRepay = poPrincipal + poFee;
            uint256 denominator = poPosition.totalDeployed == 0 ? 1 : poPosition.totalDeployed;
            for (uint256 i = 0; i < poPosition.allocations.length; i++) {
                Allocation memory poAlloc = poPosition.allocations[i];
                uint256 share = (poAlloc.amount * totalRepay) / denominator;
                CapitalAccount storage acct = _requireAccount(poAlloc.investor);
                acct.available += share;
                _decreaseDeployed(acct, poAlloc.amount);
            }
            PurchaseOrder storage po = _requirePurchaseOrder(invoice.poId);
            po.status = PoStatus.RepaidByInvoiceTakeout;
            poPosition.repaid = true;
        }

        uint256 supplierPayout = effectivePrice - totalTakeout;

        InvoicePosition storage position = invoicePositions[invoiceId];
        position.invoiceId = invoiceId;
        position.poPositionId = hasPo ? invoice.poId : "";
        position.purchasePrice = purchasePrice;
        position.partialCollected = 0;
        position.settled = false;
        for (uint256 i = 0; i < allocations.length; i++) {
            position.allocations.push(allocations[i]);
        }

        acquisitionRecords[invoiceId] = AcquisitionRecord({
            invoiceId: invoiceId,
            fundingType: fundingType,
            purchasePrice: purchasePrice,
            poPrincipalRetired: poPrincipal,
            poFeePaid: poFee,
            supplierResidual: supplierPayout,
            executedAt: uint64(block.timestamp)
        });

        invoice.status = InvoiceStatus.AcquisitionActive;

        emit AcquisitionExecuted(
            invoiceId, fundingType, purchasePrice, topup, poPrincipal, poFee, supplierPayout
        );

        if (supplierPayout > 0) {
            token.safeTransfer(invoice.supplier, supplierPayout);
        }
    }

    /// @dev Replaces the NEAR `collection:<invoice_id>` transfer-call branch.
    /// The debtor pulls tokens through the standard ERC-20 approval flow.
    function collect(string calldata invoiceId, uint256 amount) external nonReentrant whenNotPaused {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(invoice.debtor == msg.sender, "Only debtor can pay");
        require(
            invoice.status == InvoiceStatus.AcquisitionActive || invoice.status == InvoiceStatus.CollectionPartial,
            ERR_WRONG_STATUS
        );
        require(amount > 0, ERR_BAD_AMOUNT);

        InvoicePosition storage position = invoicePositions[invoiceId];
        require(bytes(position.invoiceId).length > 0, ERR_NOT_FOUND);
        token.safeTransferFrom(msg.sender, address(this), amount);

        position.partialCollected += amount;
        Allocation[] storage allocs = position.allocations;
        uint256 totalAlloc;
        for (uint256 i = 0; i < allocs.length; i++) {
            totalAlloc += allocs[i].amount;
        }
        require(totalAlloc > 0, ERR_BAD_AMOUNT);

        uint256 distributed;
        uint256 lastInvestorIndex = type(uint256).max;
        for (uint256 i = 0; i < allocs.length; i++) {
            if (allocs[i].amount == 0) continue;
            lastInvestorIndex = i;
            uint256 share = (amount * allocs[i].amount) / totalAlloc;
            if (share > 0) {
                CapitalAccount storage acct = _requireAccount(allocs[i].investor);
                acct.available += share;
                _decreaseDeployed(acct, share);
                distributed += share;
            }
        }
        // Assign integer-division dust to the last investor so no funds are stranded.
        if (distributed < amount && lastInvestorIndex != type(uint256).max) {
            CapitalAccount storage acct = _requireAccount(allocs[lastInvestorIndex].investor);
            uint256 dust = amount - distributed;
            acct.available += dust;
            _decreaseDeployed(acct, dust);
        }

        if (position.partialCollected >= invoice.faceValue) {
            invoice.status = InvoiceStatus.Settled;
            position.settled = true;
        } else {
            invoice.status = InvoiceStatus.CollectionPartial;
        }

        emit CollectionReceived(invoiceId, msg.sender, amount);
    }

    /// @dev Replaces the NEAR `topup:<invoice_id>` transfer-call branch.
    function topUp(string calldata invoiceId, uint256 amount) external nonReentrant whenNotPaused {
        Invoice storage invoice = _requireInvoice(invoiceId);
        require(invoice.supplier == msg.sender, ERR_SUPPLIER_ONLY);
        require(
            invoice.status == InvoiceStatus.AssignmentRecorded || invoice.status == InvoiceStatus.AwaitingTopUp,
            ERR_WRONG_STATUS
        );
        require(amount > 0, ERR_BAD_AMOUNT);
        token.safeTransferFrom(msg.sender, address(this), amount);
        invoiceTopups[invoiceId] += amount;
        emit TopUpReceived(invoiceId, msg.sender, amount);
    }

    // ---------- Internal helpers ----------

    function _hasCapitalAccount(address investor) internal view returns (bool) {
        return capitalAccountExists[investor];
    }

    function _requireAccount(address investor) internal view returns (CapitalAccount storage acct) {
        acct = capitalAccounts[investor];
        require(_hasCapitalAccount(investor), ERR_NO_ACCOUNT);
    }

    function _hasPurchaseOrder(string memory id) internal view returns (bool) {
        return bytes(purchaseOrders[id].id).length > 0;
    }

    function _requirePurchaseOrder(string memory id) internal view returns (PurchaseOrder storage po) {
        po = purchaseOrders[id];
        require(_hasPurchaseOrder(id), ERR_NOT_FOUND);
    }

    function _hasInvoice(string calldata id) internal view returns (bool) {
        return bytes(invoices[id].id).length > 0;
    }

    function _requireInvoice(string calldata id) internal view returns (Invoice storage invoice) {
        invoice = invoices[id];
        require(_hasInvoice(id), ERR_NOT_FOUND);
    }

    function _validateAllocations(Allocation[] calldata allocations, uint256 expectedTotal, bool checkPolicy) internal view {
        require(allocations.length > 0 && allocations.length <= MAX_ALLOCATIONS, "Bad allocation count");
        uint256 total;
        for (uint256 i = 0; i < allocations.length; i++) {
            require(allocations[i].investor != address(0), ERR_NO_ACCOUNT);
            require(allocations[i].amount > 0, ERR_BAD_AMOUNT);
            total += allocations[i].amount;
            if (checkPolicy) {
                CapitalAccount storage acct = _requireAccount(allocations[i].investor);
                require(acct.available >= allocations[i].amount, ERR_INSUFFICIENT);
                require(allocations[i].amount <= acct.policy.maxPoSize, "Exceeds investor max_po_size");
            }
        }
        require(total == expectedTotal, "Allocations must equal expected total");
    }

    function _decreaseDeployed(CapitalAccount storage acct, uint256 amount) internal {
        if (acct.deployed > amount) {
            acct.deployed -= amount;
        } else {
            acct.deployed = 0;
        }
    }
}
