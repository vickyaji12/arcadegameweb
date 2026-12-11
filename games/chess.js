/* ============================================================
   Arcade Game Hub — Chess Engine (2-Player Local & Bot AI)
   Full Official Rules: Castling, En Passant, Promotion,
   Check, Checkmate, Stalemate, Undo, Flip Board
   ============================================================ */

(function () {
  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const UNICODE_CAPTURED = {
    w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' },
    b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' },
  };

  // Piece-Square Tables (White perspective, row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [0, 0, 0, 0, 0, 0, 0, 0],
      [50, 50, 50, 50, 50, 50, 50, 50],
      [10, 10, 20, 30, 30, 20, 10, 10],
      [5, 5, 10, 25, 25, 10, 5, 5],
      [0, 0, 0, 20, 20, 0, 0, 0],
      [5, -5, -10, 0, 0, -10, -5, 5],
      [5, 10, 10, -20, -20, 10, 10, 5],
      [0, 0, 0, 0, 0, 0, 0, 0],
    ],
    n: [
      [-50, -40, -30, -30, -30, -30, -40, -50],
      [-40, -20, 0, 0, 0, 0, -20, -40],
      [-30, 0, 10, 15, 15, 10, 0, -30],
      [-30, 5, 15, 20, 20, 15, 5, -30],
      [-30, 0, 15, 20, 20, 15, 0, -30],
      [-30, 5, 10, 15, 15, 10, 5, -30],
      [-40, -20, 0, 5, 5, 0, -20, -40],
      [-50, -40, -30, -30, -30, -30, -40, -50],
    ],
    b: [
      [-20, -10, -10, -10, -10, -10, -10, -20],
      [-10, 0, 0, 0, 0, 0, 0, -10],
      [-10, 0, 5, 10, 10, 5, 0, -10],
      [-10, 5, 5, 10, 10, 5, 5, -10],
      [-10, 0, 10, 10, 10, 10, 0, -10],
      [-10, 10, 10, 10, 10, 10, 10, -10],
      [-10, 5, 0, 0, 0, 0, 5, -10],
      [-20, -10, -10, -10, -10, -10, -10, -20],
    ],
    r: [
      [0, 0, 0, 0, 0, 0, 0, 0],
      [5, 10, 10, 10, 10, 10, 10, 5],
      [-5, 0, 0, 0, 0, 0, 0, -5],
      [-5, 0, 0, 0, 0, 0, 0, -5],
      [-5, 0, 0, 0, 0, 0, 0, -5],
      [-5, 0, 0, 0, 0, 0, 0, -5],
      [-5, 0, 0, 0, 0, 0, 0, -5],
      [0, 0, 0, 5, 5, 0, 0, 0],
    ],
    q: [
      [-20, -10, -10, -5, -5, -10, -10, -20],
      [-10, 0, 0, 0, 0, 0, 0, -10],
      [-10, 0, 5, 5, 5, 5, 0, -10],
      [-5, 0, 5, 5, 5, 5, 0, -5],
      [0, 0, 5, 5, 5, 5, 0, -5],
      [-10, 5, 5, 5, 5, 5, 0, -10],
      [-10, 0, 5, 0, 0, 0, 0, -10],
      [-20, -10, -10, -5, -5, -10, -10, -20],
    ],
    k: [
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-30, -40, -40, -50, -50, -40, -40, -30],
      [-20, -30, -30, -40, -40, -30, -30, -20],
      [-10, -20, -20, -20, -20, -20, -20, -10],
      [20, 20, 0, 0, 0, 0, 20, 20],
      [20, 30, 10, 0, 0, 10, 30, 20],
    ],
  };

  // Crisp Staunton-style SVG Chess Pieces
  function getPieceSVG(piece) {
    const isWhite = piece.color === 'w';
    const fill = isWhite ? '#FDFBF9' : '#2B272A';
    const stroke = isWhite ? '#2B272A' : '#1A181A';
    const detail = isWhite ? '#2B272A' : '#E9E3DE';

    const shapes = {
      p: `<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`,
      r: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
            <path d="M34 14l-3 3H14l-3-3"/>
            <path d="M31 17v12.5H14V17"/>
            <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
            <path d="M11 14h23" fill="none" stroke="${detail}" stroke-width="1.3"/>
          </g>`,
      n: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/>
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"/>
            <circle cx="15" cy="15.5" r="1.2" fill="${detail}" stroke="none"/>
          </g>`,
      b: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
            <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
            <circle cx="22.5" cy="8" r="2.5"/>
            <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" fill="none" stroke="${detail}" stroke-width="1.5"/>
          </g>`,
      q: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="6" cy="12" r="2.4"/><circle cx="14" cy="9" r="2.4"/>
            <circle cx="22.5" cy="8" r="2.4"/><circle cx="31" cy="9" r="2.4"/>
            <circle cx="39" cy="12" r="2.4"/>
            <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
            <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
            <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="${detail}" stroke-width="1.4"/>
          </g>`,
      k: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22.5 11.63V6M20 8h5" fill="none" stroke="${stroke}" stroke-width="2"/>
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
            <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
            <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0M11.5 37c5.5-3 15.5-3 21 0" fill="none" stroke="${detail}" stroke-width="1.4"/>
          </g>`,
    };

    return `<svg class="piece-svg" viewBox="0 0 45 45" aria-hidden="true">${shapes[piece.type]}</svg>`;
  }

  // ─── Game State ───────────────────────────────────────────
  let game = null;
  let mode = 'bot'; // 'bot' | 'pvp'
  let botLevel = '2'; // '1' | '2' | '3' | 'master'
  let flipped = false;
  let selectedSq = null;
  let legalMovesForSelected = [];
  let hintMove = null;
  let pendingPromotion = null;
  let botThinking = false;
  let historyStack = [];

  function createInitialState() {
    const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let c = 0; c < 8; c++) {
      board[0][c] = { type: back[c], color: 'b' };
      board[1][c] = { type: 'p', color: 'b' };
      board[6][c] = { type: 'p', color: 'w' };
      board[7][c] = { type: back[c], color: 'w' };
    }
    return {
      board,
      turn: 'w',
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null, // { r, c } target square
      captured: { w: [], b: [] }, // w = captured BY white, b = captured BY black
      lastMove: null,
      moves: [],
      gameOver: false,
      resultText: '',
    };
  }

  function cloneState(st) {
    return {
      board: st.board.map((row) => row.map((cell) => (cell ? { ...cell } : null))),
      turn: st.turn,
      castling: { ...st.castling },
      enPassant: st.enPassant ? { ...st.enPassant } : null,
      captured: { w: [...st.captured.w], b: [...st.captured.b] },
      lastMove: st.lastMove ? { ...st.lastMove } : null,
      moves: [...st.moves],
      gameOver: st.gameOver,
      resultText: st.resultText,
    };
  }

  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function opponent(color) {
    return color === 'w' ? 'b' : 'w';
  }

  function findKing(board, color) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === color && p.type === 'k') return { r, c };
      }
    }
    return null;
  }

  function isSquareAttacked(board, r, c, byColor) {
    // Pawn attacks
    const pawnDir = byColor === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = r + pawnDir;
      const pc = c + dc;
      if (inBounds(pr, pc)) {
        const p = board[pr][pc];
        if (p && p.color === byColor && p.type === 'p') return true;
      }
    }
    // Knight attacks
    const kn = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
    for (const [dr, dc] of kn) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p && p.color === byColor && p.type === 'n') return true;
      }
    }
    // King attacks
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const kr = r + dr, kc = c + dc;
        if (inBounds(kr, kc)) {
          const p = board[kr][kc];
          if (p && p.color === byColor && p.type === 'k') return true;
        }
      }
    }
    // Diagonal (Bishop / Queen)
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    // Orthogonal (Rook / Queen)
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let nr = r + dr, nc = c + dc;
      while (inBounds(nr, nc)) {
        const p = board[nr][nc];
        if (p) {
          if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
          break;
        }
        nr += dr; nc += dc;
      }
    }
    return false;
  }

  function isInCheck(board, color) {
    const king = findKing(board, color);
    if (!king) return false;
    return isSquareAttacked(board, king.r, king.c, opponent(color));
  }

  function generatePseudoMoves(st, color) {
    const moves = [];
    const board = st.board;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || p.color !== color) continue;

        if (p.type === 'p') {
          const dir = color === 'w' ? -1 : 1;
          const startRow = color === 'w' ? 6 : 1;
          const promoRow = color === 'w' ? 0 : 7;

          // 1 step forward
          const r1 = r + dir;
          if (inBounds(r1, c) && !board[r1][c]) {
            if (r1 === promoRow) {
              moves.push({ fromR: r, fromC: c, toR: r1, toC: c, promotion: true });
            } else {
              moves.push({ fromR: r, fromC: c, toR: r1, toC: c });
              // 2 steps forward
              const r2 = r + dir * 2;
              if (r === startRow && !board[r2][c]) {
                moves.push({ fromR: r, fromC: c, toR: r2, toC: c, doublePawn: true });
              }
            }
          }
          // Diagonal captures & en passant
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (!inBounds(r1, nc)) continue;
            const target = board[r1][nc];
            if (target && target.color !== color) {
              moves.push({
                fromR: r, fromC: c, toR: r1, toC: nc,
                capture: target.type,
                promotion: r1 === promoRow,
              });
            } else if (st.enPassant && st.enPassant.r === r1 && st.enPassant.c === nc) {
              moves.push({
                fromR: r, fromC: c, toR: r1, toC: nc,
                enPassant: true,
                capture: 'p',
              });
            }
          }
        } else if (p.type === 'n') {
          const deltas = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
          for (const [dr, dc] of deltas) {
            const nr = r + dr, nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const t = board[nr][nc];
            if (!t || t.color !== color) {
              moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: t ? t.type : null });
            }
          }
        } else if (p.type === 'b' || p.type === 'r' || p.type === 'q') {
          const dirs = [];
          if (p.type === 'b' || p.type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
          if (p.type === 'r' || p.type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
          for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (inBounds(nr, nc)) {
              const t = board[nr][nc];
              if (!t) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc });
              } else {
                if (t.color !== color) {
                  moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: t.type });
                }
                break;
              }
              nr += dr; nc += dc;
            }
          }
        } else if (p.type === 'k') {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr, nc = c + dc;
              if (!inBounds(nr, nc)) continue;
              const t = board[nr][nc];
              if (!t || t.color !== color) {
                moves.push({ fromR: r, fromC: c, toR: nr, toC: nc, capture: t ? t.type : null });
              }
            }
          }
          // Castling
          const opp = opponent(color);
          const homeRow = color === 'w' ? 7 : 0;
          if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
            const kRight = color === 'w' ? st.castling.wK : st.castling.bK;
            const qRight = color === 'w' ? st.castling.wQ : st.castling.bQ;
            if (
              kRight &&
              !board[homeRow][5] &&
              !board[homeRow][6] &&
              board[homeRow][7]?.type === 'r' &&
              board[homeRow][7]?.color === color &&
              !isSquareAttacked(board, homeRow, 5, opp) &&
              !isSquareAttacked(board, homeRow, 6, opp)
            ) {
              moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 6, castle: 'K' });
            }
            if (
              qRight &&
              !board[homeRow][3] &&
              !board[homeRow][2] &&
              !board[homeRow][1] &&
              board[homeRow][0]?.type === 'r' &&
              board[homeRow][0]?.color === color &&
              !isSquareAttacked(board, homeRow, 3, opp) &&
              !isSquareAttacked(board, homeRow, 2, opp)
            ) {
              moves.push({ fromR: homeRow, fromC: 4, toR: homeRow, toC: 2, castle: 'Q' });
            }
          }
        }
      }
    }
    return moves;
  }

  function applyMoveToState(st, move, promoPiece = 'q', recordNotation = false) {
    const next = cloneState(st);
    const board = next.board;
    const piece = board[move.fromR][move.fromC];
    const color = piece.color;
    const opp = opponent(color);

    let capturedType = null;

    if (move.enPassant) {
      const capRow = color === 'w' ? move.toR + 1 : move.toR - 1;
      capturedType = board[capRow][move.toC]?.type || 'p';
      board[capRow][move.toC] = null;
    } else if (board[move.toR][move.toC]) {
      capturedType = board[move.toR][move.toC].type;
    }

    if (capturedType) {
      next.captured[color].push(capturedType);
    }

    board[move.toR][move.toC] = {
      type: move.promotion ? promoPiece : piece.type,
      color,
    };
    board[move.fromR][move.fromC] = null;

    // Castling rook shift
    if (move.castle === 'K') {
      board[move.fromR][5] = board[move.fromR][7];
      board[move.fromR][7] = null;
    } else if (move.castle === 'Q') {
      board[move.fromR][3] = board[move.fromR][0];
      board[move.fromR][0] = null;
    }

    // Update castling rights
    if (piece.type === 'k') {
      if (color === 'w') { next.castling.wK = false; next.castling.wQ = false; }
      else { next.castling.bK = false; next.castling.bQ = false; }
    }
    if (move.fromR === 7 && move.fromC === 0) next.castling.wQ = false;
    if (move.fromR === 7 && move.fromC === 7) next.castling.wK = false;
    if (move.fromR === 0 && move.fromC === 0) next.castling.bQ = false;
    if (move.fromR === 0 && move.fromC === 7) next.castling.bK = false;
    if (move.toR === 7 && move.toC === 0) next.castling.wQ = false;
    if (move.toR === 7 && move.toC === 7) next.castling.wK = false;
    if (move.toR === 0 && move.toC === 0) next.castling.bQ = false;
    if (move.toR === 0 && move.toC === 7) next.castling.bK = false;

    // En passant target
    if (move.doublePawn) {
      next.enPassant = { r: (move.fromR + move.toR) / 2, c: move.fromC };
    } else {
      next.enPassant = null;
    }

    next.lastMove = { fromR: move.fromR, fromC: move.fromC, toR: move.toR, toC: move.toC };
    next.turn = opp;

    if (recordNotation) {
      let san = '';
      if (move.castle === 'K') san = 'O-O';
      else if (move.castle === 'Q') san = 'O-O-O';
      else {
        const pLetter = piece.type === 'p' ? (capturedType ? FILES[move.fromC] : '') : piece.type.toUpperCase();
        const cap = capturedType ? 'x' : '';
        const dest = `${FILES[move.toC]}${8 - move.toR}`;
        const promo = move.promotion ? `=${promoPiece.toUpperCase()}` : '';
        san = `${pLetter}${cap}${dest}${promo}`;
      }
      if (isInCheck(next.board, opp)) {
        const oppMoves = generateLegalMoves(next, opp);
        san += oppMoves.length === 0 ? '#' : '+';
      }
      next.moves.push(san);
    }

    return next;
  }

  function generateLegalMoves(st, color) {
    const pseudo = generatePseudoMoves(st, color);
    const legal = [];
    for (const m of pseudo) {
      const test = applyMoveToState(st, m, 'q', false);
      if (!isInCheck(test.board, color)) {
        legal.push(m);
      }
    }
    return legal;
  }

  function isInsufficientMaterial(board) {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type !== 'k') pieces.push(p);
      }
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].type === 'n' || pieces[0].type === 'b')) return true;
    return false;
  }

  // ─── Bot AI (Minimax + Alpha-Beta + PST) ──────────────────
  function evaluateBoard(board) {
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const pstRow = p.color === 'w' ? r : 7 - r;
        const val = PIECE_VALUES[p.type] + PST[p.type][pstRow][c];
        score += p.color === 'b' ? val : -val;
      }
    }
    return score;
  }

  function orderMoves(moves) {
    return moves.sort((a, b) => {
      const scoreA = (a.capture ? PIECE_VALUES[a.capture] : 0) + (a.promotion ? 800 : 0);
      const scoreB = (b.capture ? PIECE_VALUES[b.capture] : 0) + (b.promotion ? 800 : 0);
      return scoreB - scoreA;
    });
  }

  function minimax(st, depth, alpha, beta, maximizingBlack) {
    const color = maximizingBlack ? 'b' : 'w';
    const legal = generateLegalMoves(st, color);

    if (legal.length === 0) {
      if (isInCheck(st.board, color)) {
        return maximizingBlack ? -99999 - depth : 99999 + depth;
      }
      return 0; // Stalemate
    }
    if (depth === 0) {
      return evaluateBoard(st.board);
    }

    orderMoves(legal);

    if (maximizingBlack) {
      let maxEval = -Infinity;
      for (const m of legal) {
        const next = applyMoveToState(st, m, 'q', false);
        const ev = minimax(next, depth - 1, alpha, beta, false);
        if (ev > maxEval) maxEval = ev;
        if (ev > alpha) alpha = ev;
        if (beta <= alpha) break;
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (const m of legal) {
        const next = applyMoveToState(st, m, 'q', false);
        const ev = minimax(next, depth - 1, alpha, beta, true);
        if (ev < minEval) minEval = ev;
        if (ev < beta) beta = ev;
        if (beta <= alpha) break;
      }
      return minEval;
    }
  }

  function stateToFEN(st) {
    let rows = [];
    for (let r = 0; r < 8; r++) {
      let empty = 0;
      let rowStr = '';
      for (let c = 0; c < 8; c++) {
        const p = st.board[r][c];
        if (!p) {
          empty++;
        } else {
          if (empty > 0) { rowStr += empty; empty = 0; }
          rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type;
        }
      }
      if (empty > 0) rowStr += empty;
      rows.push(rowStr);
    }
    let castling = '';
    if (st.castling.wK) castling += 'K';
    if (st.castling.wQ) castling += 'Q';
    if (st.castling.bK) castling += 'k';
    if (st.castling.bQ) castling += 'q';
    if (!castling) castling = '-';

    const ep = st.enPassant ? `${FILES[st.enPassant.c]}${8 - st.enPassant.r}` : '-';
    const fullmove = Math.floor(st.moves.length / 2) + 1;
    return `${rows.join('/')} ${st.turn} ${castling} ${ep} 0 ${fullmove}`;
  }

  function matchUCIToLegalMove(st, uci) {
    if (!uci || uci.length < 4) return null;
    const fromC = FILES.indexOf(uci[0]);
    const fromR = 8 - Number(uci[1]);
    const toC = FILES.indexOf(uci[2]);
    const toR = 8 - Number(uci[3]);
    const promo = uci[4] ? uci[4].toLowerCase() : 'q';

    const legal = generateLegalMoves(st, st.turn);
    // Handle Lichess castling notation (e1h1 -> e1g1, e8h8 -> e8g8, etc.)
    let found = legal.find((m) => m.fromR === fromR && m.fromC === fromC && m.toR === toR && m.toC === toC);
    if (!found && fromC === 4 && (toC === 7 || toC === 0)) {
      const targetC = toC === 7 ? 6 : 2;
      found = legal.find((m) => m.fromR === fromR && m.fromC === 4 && m.toR === fromR && m.toC === targetC && m.castle);
    }
    return found ? { move: found, promo } : null;
  }

  async function fetchCloudBestMove(st) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    try {
      const fen = encodeURIComponent(stateToFEN(st));
      const res = await fetch(`https://lichess.org/api/cloud-eval?fen=${fen}`, {
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = await res.json();
      const firstLine = data?.pvs?.[0]?.moves;
      if (!firstLine) return null;
      const uci = firstLine.split(' ')[0];
      return matchUCIToLegalMove(st, uci);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function pickLocalBestMove(st, color, depth) {
    const legal = generateLegalMoves(st, color);
    if (legal.length === 0) return null;

    if (depth === 1 && Math.random() < 0.35) {
      return { move: legal[Math.floor(Math.random() * legal.length)], promo: 'q' };
    }

    orderMoves(legal);
    const isMax = color === 'b';
    let bestScore = isMax ? -Infinity : Infinity;
    let bestMoves = [];

    for (const m of legal) {
      const next = applyMoveToState(st, m, 'q', false);
      const score = minimax(next, depth - 1, -Infinity, Infinity, !isMax);
      if (isMax ? score > bestScore : score < bestScore) {
        bestScore = score;
        bestMoves = [m];
      } else if (score === bestScore) {
        bestMoves.push(m);
      }
    }
    return { move: bestMoves[Math.floor(Math.random() * bestMoves.length)], promo: 'q' };
  }

  async function triggerBotTurn() {
    if (mode !== 'bot' || game.turn !== 'b' || game.gameOver) return;
    botThinking = true;
    updateStatusUI();

    let chosen = null;
    if (botLevel === 'master') {
      chosen = await fetchCloudBestMove(game);
    }

    setTimeout(() => {
      if (mode !== 'bot' || game.turn !== 'b' || game.gameOver) {
        botThinking = false;
        return;
      }
      if (!chosen) {
        const depth = botLevel === 'master' ? 3 : Number(botLevel) || 2;
        chosen = pickLocalBestMove(game, 'b', depth);
      }
      botThinking = false;
      if (chosen && chosen.move) {
        commitMove(chosen.move, chosen.promo || 'q');
      }
    }, chosen ? 180 : 260);
  }

  async function showHintMove() {
    if (game.gameOver || botThinking || pendingPromotion) return;
    if (mode === 'bot' && game.turn === 'b') return;

    let chosen = await fetchCloudBestMove(game);
    if (!chosen) {
      chosen = pickLocalBestMove(game, game.turn, 2);
    }
    if (chosen && chosen.move) {
      hintMove = chosen.move;
      renderBoard();
      const fromSq = `${FILES[hintMove.fromC]}${8 - hintMove.fromR}`;
      const toSq = `${FILES[hintMove.toC]}${8 - hintMove.toR}`;
      if (typeof showToast === 'function') {
        showToast(`Saran langkah terbaik: ${fromSq} → ${toSq}`, 'info', 2800);
      }
    }
  }

  // ─── Move Execution & End-Game Check ──────────────────────
  function commitMove(move, promoPiece = 'q') {
    historyStack.push(cloneState(game));
    game = applyMoveToState(game, move, promoPiece, true);
    selectedSq = null;
    legalMovesForSelected = [];
    hintMove = null;

    const nextMoves = generateLegalMoves(game, game.turn);
    const inCheck = isInCheck(game.board, game.turn);

    if (nextMoves.length === 0) {
      game.gameOver = true;
      if (inCheck) {
        const winner = game.turn === 'w' ? 'Hitam' : 'Putih';
        game.resultText = `Skakmat! ${winner} Menang 🏆`;
        if (typeof showOverlay === 'function') {
          showOverlay('Skakmat! 👑', `${winner} memenangkan pertandingan!`, 'Main Lagi', resetGame);
        }
      } else {
        game.resultText = 'Remis (Stalemate) 🤝';
        if (typeof showOverlay === 'function') {
          showOverlay('Permainan Remis 🤝', 'Tidak ada langkah legal tersisa (Stalemate).', 'Main Lagi', resetGame);
        }
      }
    } else if (isInsufficientMaterial(game.board)) {
      game.gameOver = true;
      game.resultText = 'Remis (Materi Tidak Cukup) 🤝';
      if (typeof showOverlay === 'function') {
        showOverlay('Permainan Remis 🤝', 'Bidak tersisa tidak cukup untuk skakmat.', 'Main Lagi', resetGame);
      }
    }

    renderAll();

    if (!game.gameOver && mode === 'bot' && game.turn === 'b') {
      triggerBotTurn();
    }
  }

  // ─── Promotion Picker ─────────────────────────────────────
  function openPromotionPicker(move, color) {
    pendingPromotion = move;
    const modal = document.getElementById('promo-modal');
    const options = document.getElementById('promo-options');
    options.innerHTML = '';

    for (const type of ['q', 'r', 'b', 'n']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'promo-choice';
      btn.innerHTML = getPieceSVG({ type, color });
      btn.addEventListener('click', () => {
        modal.classList.remove('active');
        const m = pendingPromotion;
        pendingPromotion = null;
        if (m) commitMove(m, type);
      });
      options.appendChild(btn);
    }
    modal.classList.add('active');
  }

  // ─── Square Interaction ───────────────────────────────────
  function handleSquareClick(r, c) {
    if (game.gameOver || botThinking || pendingPromotion) return;
    if (mode === 'bot' && game.turn === 'b') return;

    const clickedPiece = game.board[r][c];

    // If a move target is clicked
    if (selectedSq) {
      const matched = legalMovesForSelected.find((m) => m.toR === r && m.toC === c);
      if (matched) {
        if (matched.promotion) {
          openPromotionPicker(matched, game.turn);
        } else {
          commitMove(matched);
        }
        return;
      }
    }

    // Select own piece
    if (clickedPiece && clickedPiece.color === game.turn) {
      if (selectedSq && selectedSq.r === r && selectedSq.c === c) {
        selectedSq = null;
        legalMovesForSelected = [];
      } else {
        selectedSq = { r, c };
        const allLegal = generateLegalMoves(game, game.turn);
        legalMovesForSelected = allLegal.filter((m) => m.fromR === r && m.fromC === c);
      }
      renderBoard();
    } else {
      selectedSq = null;
      legalMovesForSelected = [];
      renderBoard();
    }
  }

  // ─── Rendering ────────────────────────────────────────────
  function renderBoard() {
    const boardEl = document.getElementById('chess-board');
    if (!boardEl) return;
    boardEl.innerHTML = '';

    const kingInCheck = isInCheck(game.board, game.turn) ? findKing(game.board, game.turn) : null;

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flipped ? 7 - vr : vr;
        const c = flipped ? 7 - vc : vc;

        const sq = document.createElement('div');
        const isLight = (r + c) % 2 === 0;
        sq.className = `square ${isLight ? 'light' : 'dark'}`;
        sq.setAttribute('role', 'gridcell');

        if (
          game.lastMove &&
          ((game.lastMove.fromR === r && game.lastMove.fromC === c) ||
            (game.lastMove.toR === r && game.lastMove.toC === c))
        ) {
          sq.classList.add('last-move');
        }

        if (selectedSq && selectedSq.r === r && selectedSq.c === c) {
          sq.classList.add('selected');
        }

        if (kingInCheck && kingInCheck.r === r && kingInCheck.c === c) {
          sq.classList.add('king-check');
        }

        if (
          hintMove &&
          ((hintMove.fromR === r && hintMove.fromC === c) ||
            (hintMove.toR === r && hintMove.toC === c))
        ) {
          sq.classList.add('hint-square');
        }

        const legalTarget = legalMovesForSelected.find((m) => m.toR === r && m.toC === c);
        if (legalTarget) {
          sq.classList.add(legalTarget.capture ? 'legal-capture' : 'legal-move');
        }

        // Board coordinates on edges
        if (vc === 0) {
          const rankLbl = document.createElement('span');
          rankLbl.className = 'square-coord-rank';
          rankLbl.textContent = 8 - r;
          sq.appendChild(rankLbl);
        }
        if (vr === 7) {
          const fileLbl = document.createElement('span');
          fileLbl.className = 'square-coord-file';
          fileLbl.textContent = FILES[c];
          sq.appendChild(fileLbl);
        }

        const piece = game.board[r][c];
        if (piece) {
          sq.insertAdjacentHTML('beforeend', getPieceSVG(piece));
        }

        sq.addEventListener('click', () => handleSquareClick(r, c));
        boardEl.appendChild(sq);
      }
    }
  }

  function updateStatusUI() {
    const banner = document.getElementById('turn-banner');
    const dot = document.getElementById('turn-dot');
    const turnText = document.getElementById('turn-text');
    const statusBadge = document.getElementById('status-badge');

    const inCheck = isInCheck(game.board, game.turn);
    banner.classList.toggle('in-check', inCheck && !game.gameOver);
    dot.classList.toggle('black', game.turn === 'b');

    if (game.gameOver) {
      turnText.textContent = game.resultText;
      statusBadge.textContent = 'Selesai';
    } else if (botThinking) {
      turnText.textContent = 'Bot sedang berpikir...';
      statusBadge.textContent = '⏳ Giliran Bot';
    } else {
      const sideName = game.turn === 'w' ? 'Putih' : mode === 'bot' ? 'Bot (Hitam)' : 'Hitam';
      turnText.textContent = `Giliran ${sideName}`;
      statusBadge.textContent = inCheck ? '⚠️ SKAK!' : mode === 'bot' ? '🤖 vs Bot' : '👥 2 Player';
    }
  }

  function renderCapturedAndHistory() {
    const byWhiteEl = document.getElementById('captured-by-white');
    const byBlackEl = document.getElementById('captured-by-black');
    const advWhite = document.getElementById('adv-white');
    const advBlack = document.getElementById('adv-black');

    const sortOrder = { q: 1, r: 2, b: 3, n: 4, p: 5 };
    const wList = [...game.captured.w].sort((a, b) => sortOrder[a] - sortOrder[b]);
    const bList = [...game.captured.b].sort((a, b) => sortOrder[a] - sortOrder[b]);

    byWhiteEl.textContent = wList.length ? wList.map((t) => UNICODE_CAPTURED.b[t]).join(' ') : '—';
    byBlackEl.textContent = bList.length ? bList.map((t) => UNICODE_CAPTURED.w[t]).join(' ') : '—';

    const wPts = wList.reduce((acc, t) => acc + Math.round(PIECE_VALUES[t] / 100), 0);
    const bPts = bList.reduce((acc, t) => acc + Math.round(PIECE_VALUES[t] / 100), 0);
    advWhite.textContent = wPts > bPts ? `+${wPts - bPts}` : '';
    advBlack.textContent = bPts > wPts ? `+${bPts - wPts}` : '';

    const histEl = document.getElementById('move-history');
    const countEl = document.getElementById('move-count');
    countEl.textContent = `${game.moves.length} langkah`;

    if (game.moves.length === 0) {
      histEl.innerHTML =
        '<p style="text-align:center;color:var(--charcoal);padding:1rem 0;">Belum ada langkah. Sentuh atau klik bidak putih untuk mulai.</p>';
      return;
    }

    let html = '';
    for (let i = 0; i < game.moves.length; i += 2) {
      const num = Math.floor(i / 2) + 1;
      const wMove = game.moves[i] || '';
      const bMove = game.moves[i + 1] || '';
      html += `<div class="move-row"><span class="move-num">${num}.</span><span class="move-san">${wMove}</span><span class="move-san">${bMove}</span></div>`;
    }
    histEl.innerHTML = html;
    histEl.scrollTop = histEl.scrollHeight;
  }

  function renderAll() {
    renderBoard();
    updateStatusUI();
    renderCapturedAndHistory();
  }

  function resetGame() {
    botThinking = false;
    pendingPromotion = null;
    selectedSq = null;
    legalMovesForSelected = [];
    hintMove = null;
    historyStack = [];
    game = createInitialState();
    renderAll();
  }

  function undoMove() {
    if (botThinking || historyStack.length === 0) return;
    if (mode === 'bot' && game.turn === 'w' && historyStack.length >= 2) {
      historyStack.pop();
      game = historyStack.pop();
    } else {
      game = historyStack.pop();
    }
    selectedSq = null;
    legalMovesForSelected = [];
    hintMove = null;
    renderAll();
  }

  // ─── Event Wiring ─────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    const diffSelect = document.getElementById('bot-difficulty');

    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        mode = btn.dataset.mode;
        diffSelect.style.display = mode === 'bot' ? 'inline-block' : 'none';
        resetGame();
        if (typeof showToast === 'function') {
          showToast(
            mode === 'bot' ? 'Mode Lawan Bot aktif (Kamu bermain Putih).' : 'Mode 2 Player Lokal aktif!',
            'info',
            2200
          );
        }
      });
    });

    diffSelect.addEventListener('change', (e) => {
      botLevel = e.target.value || '2';
      resetGame();
    });

    document.getElementById('btn-new-game').addEventListener('click', resetGame);
    document.getElementById('btn-undo').addEventListener('click', undoMove);
    document.getElementById('btn-hint').addEventListener('click', showHintMove);
    document.getElementById('btn-flip').addEventListener('click', () => {
      flipped = !flipped;
      renderBoard();
    });

    resetGame();
  });
})();
