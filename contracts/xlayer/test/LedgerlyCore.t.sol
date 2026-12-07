// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {LedgerlyCore} from "../src/LedgerlyCore.sol";
import {MockUSDC} from "../src/MockUSDC.sol";
import {QuoteSignatures} from "../src/libraries/QuoteSignatures.sol";
import {Allocation, CapitalAccount, Invoice, InvoiceStatus, PoStatus, Policy, PurchaseOrder} from "../src/libraries/LedgerlyTypes.sol";
import {Vm, VM_ADDRESS} from "./Vm.sol";

contract LedgerlyCoreTest {
    Vm constant vm = Vm(VM_ADDRESS);

    uint256 constant ORACLE_PK = 0xA11CE;
    uint256 constant SUPPLIER_PK = 0xB0B;
    uint256 constant INVESTOR_PK = 0xC0FFEE;
    uint256 constant PO_INVESTOR_PK = 0xD00D;

    address constant OPERATOR = address(0x1000);
    address constant VERIFIER = address(0x1001);
    address constant BUYER = address(0x2000);
    address constant PAYEE = address(0x3000);

    address oracle;
    address supplier;
    address investor;
    address poInvestor;

    MockUSDC token;
    LedgerlyCore core;

    function setUp() public {
        vm.warp(1_700_000_000);
        oracle = vm.addr(ORACLE_PK);
        supplier = vm.addr(SUPPLIER_PK);
        investor = vm.addr(INVESTOR_PK);
        poInvestor = vm.addr(PO_INVESTOR_PK);
        token = new MockUSDC();
        core = new LedgerlyCore(OPERATOR, oracle, VERIFIER, address(token));
        vm.deal(OPERATOR, 1 ether);
    }

    // ---------- helpers ----------

    function _policy(uint256 maxPoSize) internal pure returns (Policy memory) {
        return Policy({maxPoSize: maxPoSize, maxInvoiceSize: maxPoSize, maxTenorDays: 365, minRiskTier: 0, maxPerOpportunityBps: 10_000});
    }

    function _createCapital(address account, uint256 amount) internal {
        vm.prank(account);
        core.createCapitalAccount(amount, _policy(amount));
    }

    function _domainSeparator() internal view returns (bytes32) {
        return
            keccak256(
                abi.encode(
                    keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                    keccak256("LedgerlyCore"),
                    keccak256("1"),
                    block.chainid,
                    address(core)
                )
            );
    }

    function _quoteDigest(string memory invoiceId, uint256 purchasePrice, string memory nonce)
        internal
        view
        returns (bytes32)
    {
        QuoteSignatures.QuoteFields memory fields = QuoteSignatures.QuoteFields({
            invoiceId: invoiceId,
            originationFeeBps: 250,
            annualRateBps: 1_200,
            riskAdjBps: 100,
            purchasePrice: purchasePrice,
            nonce: nonce
        });
        return keccak256(abi.encodePacked("\x19\x01", _domainSeparator(), QuoteSignatures.hashQuote(fields)));
    }

    function _signQuote(string memory invoiceId, uint256 purchasePrice, string memory nonce, uint256 pk)
        internal
        view
        returns (bytes memory)
    {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, _quoteDigest(invoiceId, purchasePrice, nonce));
        return abi.encodePacked(r, s, v);
    }

    function _signAccept(string memory invoiceId, string memory docHash, bytes32 quoteHash, uint256 pk)
        internal
        view
        returns (bytes memory signature)
    {
        bytes32 structHash = QuoteSignatures.hashAcceptOffer(invoiceId, docHash, quoteHash);
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", _domainSeparator(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _submitDirectInvoice(string memory id, uint256 faceValue) internal {
        vm.prank(supplier);
        core.submitInvoice(id, BUYER, "", faceValue, uint64(block.timestamp + 30 days), "evidence-direct");
    }

    function _prepareDirectInvoice(string memory id, uint256 faceValue, uint256 purchasePrice)
        internal
        returns (bytes32 quoteHash)
    {
        _submitDirectInvoice(id, faceValue);
        vm.prank(BUYER);
        core.confirmInvoice(id);
        vm.prank(OPERATOR);
        core.verifyInvoice(id);
        quoteHash = _quoteDigest(id, purchasePrice, "nonce-1");
        bytes memory sig = _signQuote(id, purchasePrice, "nonce-1", ORACLE_PK);
        vm.prank(OPERATOR);
        core.recordQuote(id, 250, 1_200, 100, purchasePrice, "nonce-1", sig);
        bytes memory acceptSig = _signAccept(id, "assignment-doc", quoteHash, SUPPLIER_PK);
        vm.prank(supplier);
        core.acceptOffer(id, quoteHash, "assignment-doc", acceptSig);
        vm.prank(BUYER);
        core.acknowledgeAssignment(id, "notice-hash");
        vm.prank(OPERATOR);
        core.recordAssignment(id);
    }

    // ---------- tests ----------

    function testMockUsdcMetadataAndMint() public {
        require(token.decimals() == 6, "decimals");
        require(keccak256(bytes(token.symbol())) == keccak256("mUSDC"), "symbol");
        token.mint(BUYER, 1_000_000);
        require(token.balanceOf(BUYER) == 1_000_000, "mint balance");
        require(token.totalSupply() == 1_000_000, "supply");
    }

    function testCapitalAccountCreateDepositWithdraw() public {
        _createCapital(investor, 1_000_000_000);
        CapitalAccount memory acct = core.getCapitalAccount(investor);
        require(acct.available == 1_000_000_000, "initial available");
        require(token.balanceOf(address(core)) == 1_000_000_000, "core minted balance");

        token.mint(investor, 500_000_000);
        vm.prank(investor);
        token.approve(address(core), 500_000_000);
        vm.prank(investor);
        core.depositCapital(500_000_000);
        require(core.getCapitalAccount(investor).available == 1_500_000_000, "deposit credited");

        vm.prank(investor);
        core.withdraw(200_000_000);
        require(core.getCapitalAccount(investor).available == 1_300_000_000, "withdraw debited");
        require(token.balanceOf(investor) == 200_000_000, "withdraw transferred");
    }

    function testDirectInvoiceAcquisitionAndCollection() public {
        uint256 faceValue = 1_000_000_000;
        uint256 purchasePrice = 800_000_000;
        _createCapital(investor, purchasePrice);
        bytes32 quoteHash = _prepareDirectInvoice("inv-direct", faceValue, purchasePrice);

        Allocation[] memory allocations = new Allocation[](1);
        allocations[0] = Allocation({investor: investor, amount: purchasePrice});
        vm.prank(OPERATOR);
        core.executeAcquisition("inv-direct", allocations);

        require(core.getInvoice("inv-direct").status == InvoiceStatus.AcquisitionActive, "active");
        require(token.balanceOf(supplier) == purchasePrice, "supplier paid");
        require(core.getCapitalAccount(investor).deployed == purchasePrice, "deployed");
        require(quoteHash != bytes32(0), "quote hash");

        token.mint(BUYER, 600_000_000);
        vm.prank(BUYER);
        token.approve(address(core), 600_000_000);
        vm.prank(BUYER);
        core.collect("inv-direct", 600_000_000);
        require(core.getInvoice("inv-direct").status == InvoiceStatus.CollectionPartial, "partial");
        require(core.getCapitalAccount(investor).available == 600_000_000, "pro rata credit");

        token.mint(BUYER, 400_000_000);
        vm.prank(BUYER);
        token.approve(address(core), 400_000_000);
        vm.prank(BUYER);
        core.collect("inv-direct", 400_000_000);
        require(core.getInvoice("inv-direct").status == InvoiceStatus.Settled, "settled");
        require(core.getInvoicePosition("inv-direct").settled, "position settled");
        require(core.getCapitalAccount(investor).deployed == 0, "deployed cleared");
    }

    function testPoTakeoutShortfallTopUpAndRepayment() public {
        uint256 faceValue = 1_000_000_000;
        uint256 principal = 400_000_000;
        uint256 fee = 4_000_000; // 1%
        uint256 purchasePrice = 300_000_000;

        _createCapital(poInvestor, principal);
        _createCapital(investor, purchasePrice);

        vm.prank(supplier);
        core.createPurchaseOrder("po-1", BUYER, faceValue, principal, PAYEE, "po-evidence");
        vm.prank(BUYER);
        core.confirmPurchaseOrder("po-1");
        vm.prank(OPERATOR);
        core.verifyPurchaseOrder("po-1");
        vm.prank(OPERATOR);
        core.openPoOpportunity("po-1");

        Allocation[] memory poAllocations = new Allocation[](1);
        poAllocations[0] = Allocation({investor: poInvestor, amount: principal});
        vm.prank(OPERATOR);
        core.fundPoOpportunity("po-1", poAllocations);
        require(core.getPurchaseOrder("po-1").status == PoStatus.Active, "po active");
        require(token.balanceOf(PAYEE) == principal, "payee paid");

        vm.prank(BUYER);
        core.recordMilestone("po-1", "goods_shipped", "bl-hash");
        require(core.getMilestones("po-1").length == 1, "milestone recorded");

        vm.prank(supplier);
        core.submitInvoice("inv-po", BUYER, "po-1", faceValue, uint64(block.timestamp + 30 days), "inv-evidence");
        vm.prank(OPERATOR);
        core.verifyInvoice("inv-po");
        bytes32 quoteHash = _quoteDigest("inv-po", purchasePrice, "nonce-po");
        bytes memory sig = _signQuote("inv-po", purchasePrice, "nonce-po", ORACLE_PK);
        vm.prank(OPERATOR);
        core.recordQuote("inv-po", 250, 1_200, 100, purchasePrice, "nonce-po", sig);
        vm.prank(supplier);
        core.acceptOffer("inv-po", quoteHash, "assignment-doc", _signAccept("inv-po", "assignment-doc", quoteHash, SUPPLIER_PK));
        vm.prank(BUYER);
        core.acknowledgeAssignment("inv-po", "notice-hash");
        vm.prank(OPERATOR);
        core.recordAssignment("inv-po");

        Allocation[] memory allocations = new Allocation[](1);
        allocations[0] = Allocation({investor: investor, amount: purchasePrice});
        vm.prank(OPERATOR);
        core.executeAcquisition("inv-po", allocations);
        require(core.getInvoice("inv-po").status == InvoiceStatus.AwaitingTopUp, "shortfall state");
        require(core.getTopup("inv-po") == 0, "no topup yet");

        uint256 needed = principal + fee - purchasePrice;
        token.mint(supplier, needed);
        vm.prank(supplier);
        token.approve(address(core), needed);
        vm.prank(supplier);
        core.topUp("inv-po", needed);
        require(core.getTopup("inv-po") == needed, "topup recorded");

        vm.prank(OPERATOR);
        core.executeAcquisition("inv-po", allocations);
        require(core.getInvoice("inv-po").status == InvoiceStatus.AcquisitionActive, "active");
        require(core.getPurchaseOrder("po-1").status == PoStatus.RepaidByInvoiceTakeout, "po repaid");
        require(core.getPoPosition("po-1").repaid, "position repaid");
        require(core.getCapitalAccount(poInvestor).available == principal + fee, "po investor repaid with fee");
        require(token.balanceOf(supplier) == 0, "no supplier residual");
        require(core.getAcquisitionRecord("inv-po").poFeePaid == fee, "fee recorded");
    }

    function testSignatureAndPermissionGuards() public {
        uint256 faceValue = 1_000_000_000;
        uint256 purchasePrice = 800_000_000;
        _submitDirectInvoice("inv-guard", faceValue);
        vm.prank(BUYER);
        core.confirmInvoice("inv-guard");
        vm.prank(OPERATOR);
        core.verifyInvoice("inv-guard");

        bytes32 quoteHash = _quoteDigest("inv-guard", purchasePrice, "n");
        bytes memory badSig = _signQuote("inv-guard", purchasePrice, "n", SUPPLIER_PK);
        vm.prank(OPERATOR);
        vm.expectRevert("ERR_BAD_SIGNATURE");
        core.recordQuote("inv-guard", 250, 1_200, 100, purchasePrice, "n", badSig);

        bytes memory goodSig = _signQuote("inv-guard", purchasePrice, "n", ORACLE_PK);
        vm.prank(OPERATOR);
        core.recordQuote("inv-guard", 250, 1_200, 100, purchasePrice, "n", goodSig);

        vm.prank(supplier);
        vm.expectRevert("ERR_BAD_SIGNATURE");
        core.acceptOffer("inv-guard", quoteHash, "doc", _signAccept("inv-guard", "doc", quoteHash, ORACLE_PK));

        vm.prank(BUYER);
        vm.expectRevert("ERR_OPERATOR_ONLY");
        core.verifyInvoice("inv-other");

        vm.prank(BUYER);
        vm.expectRevert("ERR_VERIFIER_ONLY");
        core.markBlSeen("bl-1");
        vm.prank(VERIFIER);
        core.markBlSeen("bl-1");
        require(core.getBlSeen("bl-1"), "bl seen");
    }

    function testAllocationValidation() public {
        _createCapital(poInvestor, 400_000_000);
        vm.prank(supplier);
        core.createPurchaseOrder("po-2", BUYER, 1_000_000_000, 400_000_000, PAYEE, "e");
        vm.prank(BUYER);
        core.confirmPurchaseOrder("po-2");
        vm.prank(OPERATOR);
        core.verifyPurchaseOrder("po-2");
        vm.prank(OPERATOR);
        core.openPoOpportunity("po-2");

        Allocation[] memory bad = new Allocation[](1);
        bad[0] = Allocation({investor: poInvestor, amount: 399_000_000});
        vm.prank(OPERATOR);
        vm.expectRevert("Allocations must equal expected total");
        core.fundPoOpportunity("po-2", bad);

        Allocation[] memory good = new Allocation[](1);
        good[0] = Allocation({investor: poInvestor, amount: 400_000_000});
        vm.prank(OPERATOR);
        core.fundPoOpportunity("po-2", good);
        require(core.getCapitalAccount(poInvestor).deployed == 400_000_000, "deployed");
    }
}
