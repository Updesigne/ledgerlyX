// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @dev EIP-712 type hashes for the two off-chain signatures used by Ledgerly.
library QuoteSignatures {
    bytes32 public constant QUOTE_TYPEHASH =
        keccak256(
            "Quote(string invoiceId,uint32 originationFeeBps,uint32 annualRateBps,int32 riskAdjBps,uint256 purchasePrice,string nonce)"
        );

    bytes32 public constant ACCEPT_OFFER_TYPEHASH =
        keccak256("AcceptOffer(string invoiceId,string assignmentDocHash,bytes32 quoteHash)");

    struct QuoteFields {
        string invoiceId;
        uint32 originationFeeBps;
        uint32 annualRateBps;
        int32 riskAdjBps;
        uint256 purchasePrice;
        string nonce;
    }

    function hashQuote(QuoteFields memory fields) internal pure returns (bytes32) {
        return
            keccak256(
                abi.encode(
                    QUOTE_TYPEHASH,
                    keccak256(bytes(fields.invoiceId)),
                    fields.originationFeeBps,
                    fields.annualRateBps,
                    fields.riskAdjBps,
                    fields.purchasePrice,
                    keccak256(bytes(fields.nonce))
                )
            );
    }

    function hashAcceptOffer(string memory invoiceId, string memory assignmentDocHash, bytes32 quoteHash)
        internal
        pure
        returns (bytes32)
    {
        return
            keccak256(
                abi.encode(
                    ACCEPT_OFFER_TYPEHASH,
                    keccak256(bytes(invoiceId)),
                    keccak256(bytes(assignmentDocHash)),
                    quoteHash
                )
            );
    }
}
