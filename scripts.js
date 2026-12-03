// =====================================================================
//  Helper functions
// =====================================================================

function cell(index) {
    return document.getElementById('c' + (index + 1));
}

function setCell(index, mark) {
    cell(index).textContent = mark;
}

function setLabel(id, text) {
    document.getElementById(id).textContent = text;
}

function addChatLine(text) {
    const chatLog = document.getElementById('chat-log');
    chatLog.value += text + '\n';
    chatLog.scrollTop = chatLog.scrollHeight;
}

// Adds a function to each cell that calls everything in cell click
// handlers.  The handlers will need the index rather than the button,
// so it's passed explicitly rather than using event.target .
const cellClickHandlers = [];
for (let i = 0; i < 9; i++) {
    cell(i).onclick = () => {
        for (const handler of [...cellClickHandlers]) {
            handler(i);
        }
    };
}

// Adds a function to the list of handlers and returns
// a function to call to remove the handler.
function onCellClick(handler) {
    cellClickHandlers.push(handler);
    return () => {
        const pos = cellClickHandlers.indexOf(handler);
        if (pos !== -1) cellClickHandlers.splice(pos, 1);
    };
}

// =====================================================================
//  Connection between tabs (Already works)
//  BroadcastChannel sends a message to every other tab that opened a
//  channel with the same name. It never sends back to yourself.
// =====================================================================
class Connection {
    constructor(room) {
        this.id = Math.random().toString(36).slice(2, 6);   // short random id for this tab
        this.channel = new BroadcastChannel('tictactoe-' + room);
        this.handlers = [];

        // Runs every time ANOTHER tab sends something on this channel.
        this.channel.onmessage = (event) => {
            const msg = event.data;
            console.log('received', msg);
            for (const handler of [...this.handlers]) {
                handler(msg);
            }
        };
    }

    // Send a message object to the other tab(s). Adds "from" = this tab's id.
    // Example: conn.send({ type: 'move', index: 4, n: 0 });
    // postMessage is an asynchronous method of BroadcastChannel
    send(msg) {
        const fullMsg = { ...msg, from: this.id };
        console.log('sent', fullMsg);
        this.channel.postMessage(fullMsg);
    }

    // Call handler(msg) for every incoming message.
    // Returns a function that can be called to stop listening
    // Example:
    //   const stop = conn.onMessage(msg => console.log(msg));
    //   stop();
    onMessage(handler) {
        this.handlers.push(handler);
        // When the returned function is called the handler is removed
        // Note: the handler is remembered through the closure
        return () => {
            this.handlers = this.handlers.filter(h => h !== handler);
        };
    }
}

// =====================================================================
//  Connect button + chat (this already works)
// =====================================================================
let conn = null;

document.getElementById('connect-btn').onclick = () => {
    const room = document.getElementById('room-txt').value || 'room-1';
    conn = new Connection(room);
    setLabel('tab-lbl', 'Connected as tab ' + conn.id);

    document.getElementById('connect-btn').disabled = true;
    document.getElementById('room-txt').disabled = true;
    document.getElementById('host-btn').disabled = false;
    document.getElementById('join-btn').disabled = false;
    document.getElementById('chat-txt').disabled = false;
    document.getElementById('chat-btn').disabled = false;

    // Show chat messages from the other tab
    // Note: This is a regular function, not asynchronous.
    // The asynchronous part comes from the fact that postMessage
    // sends messages asynchronously that are queued to be
    // handled one at a time by the channel's onmessage
    // function.
    conn.onMessage((msg) => {
        if (msg.type === 'chat') {
            addChatLine(msg.from + ': ' + msg.text);
        }
    });
};

document.getElementById('chat-btn').onclick = () => {
    const input = document.getElementById('chat-txt');
    if (input.value === '') return;
    conn.send({ type: 'chat', text: input.value });   // Send to the other tab
    addChatLine('me: ' + input.value);
    input.value = '';
};

document.getElementById('host-btn').onclick = () => {
    document.getElementById('host-btn').disabled = true;
    document.getElementById('join-btn').disabled = true;
    startAsHost();
};

document.getElementById('join-btn').onclick = () => {
    document.getElementById('host-btn').disabled = true;
    document.getElementById('join-btn').disabled = true;
    startAsGuest();
};



const TURN_TIME_MS = 60 * 1000;   // 60 seconds per move
let opponentId = null;            // the other player's tab id 

// Checks the board for a winner or a draw. It returns 'X' or 'O' if there's a winner, 'draw' if the game is a draw, and null if the game is still ongoing.
function checkWinner(board) {
    //List of all 8 ways to win: 3 rows, 3 columns, and 2 diagonals. each line represents 3 board indices
    const winningLines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], //rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], //columns
        [0, 4, 8], [2, 4, 6] //diagonals
    ];

    for (const [a, b, c] of winningLines) { //pulls 3 indices out of each line
        //The winning condition is if the first cell contains 'X' or 'O' and all 3 contain the same symbol
        if (board[a] !== null && board[a] === board[b] && board[a] === board[c]) {
            return board[a]; //returns 'X' or 'O'
        }
    }

    //no winner: if every cell is filled and there's no winner then the game ends as draw, otherwise the game continues on
    return board.every(mark => mark !== null) ? 'draw' : null;
}

// Waits for the user to click on an empty cell. Returns a promise that resolves with the index of the clicked cell, or null if the timeout is reached.
function waitForClick(board, timeoutMs) {
    return new Promise((resolve) => {
        const stop = onCellClick((index) => {
            if (board[index] !== null) {
                return;  // ignore clicks on non-empty cells
            }
            stop(); //remove handler so later clicks dont change anything
            resolve(index); //promise finishes with index of the empty cell that was clicked
        });

        if (timeoutMs !== undefined) { //if a timeout is specified, set a timer to resolve the promise with null after the timeout
            setTimeout(() => {
                stop();
                resolve(null); //resolve with null if the timeout is reached
            }, timeoutMs);
        }
    });
}

// Waits for a message of one of the specified types. Returns a promise that resolves with the message, or null if the timeout is reached.
function waitForMessage(types, timeoutMs) {
    return new Promise((resolve) => {
        const stop = conn.onMessage((msg) => {
            if (!types.includes(msg.type)) {
                return; //ignore messages that are not in the types array
            }
            stop(); //remove handler so later messages dont change anything
            resolve(msg); //promise finishes with the message that was received
        });

        if (timeoutMs !== undefined) { //if a timeout is specified, set a timer to resolve the promise with null after the timeout
            setTimeout(() => {
                stop();
                resolve(null); //resolve with null if the timeout is reached
            }, timeoutMs);
        }
    });
}

// The host waits for a hello message from the guest, then sends a welcome message back and starts the game as host with mark 'X'.
async function startAsHost() {
    setLabel('game-over-lbl', 'Waiting for someone to join...');
    const helloMsg = await waitForMessage(['hello']); //wait for a hello message from the guest
    opponentId = helloMsg.from; //remember the id of the guest that sent the hello message
    conn.send({ type: 'welcome', to: opponentId }); //send a welcome message back to the guest
    playGame('X'); //start the game as host with mark 'X'
}

// The guest sends a hello message every second until a host sends back a welcome addressed to this tab, then starts the game as guest with mark 'O'.
async function startAsGuest() {
    setLabel('game-over-lbl', 'Looking for a host...');
    while (true) {
        conn.send({ type: 'hello' }); //send a hello message to the host
        const welcomeMsg = await waitForMessage(['welcome'], 1000); //wait for a welcome message from the host
        if (welcomeMsg !== null && welcomeMsg.to === conn.id) { //check if the welcome message is addressed to this guest
            opponentId = welcomeMsg.from; //remember the id of the host that sent the welcome message
            playGame('O'); //start the game as guest with mark 'O'
            break; //exit the loop since we have successfully connected to a host
        }
    }
}

// The main game loop. It alternates turns between the player and the opponent, updating the board and UI accordingly. The game continues until there's a winner or a draw.
async function playGame(myMark) {
    const board = Array(9).fill(null); //initialize the board with 9 empty cells
    let turn = 'X'; //start with 'X' turn
    let moveNumber = 0; //initialize move number to 0

    setLabel('me-lbl', myMark); //display the player's mark
    setLabel('game-over-lbl', ''); //clear the game over label

    while (checkWinner(board) === null) { //continue the game loop until there's a winner or a draw
        setLabel('next-lbl', turn); //display whose turn it is
        const stopCountdown = startCountdown(TURN_TIME_MS); //start the countdown timer for the current turn
        let index;

        if (turn === myMark) { //if it's the player's turn
            index = await waitForClick(board, TURN_TIME_MS); //wait for the player to click on an empty cell
            stopCountdown(); //stop the countdown timer
            if (index === null) { //if the player didn't click in time
                conn.send({ type: 'forfeit' }); //send a forfeit message to the opponent
                showForfeitResult('You ran out of time. You lose.'); //display the forfeit result
                return; //end the game
            }
            conn.send({ type: 'move', index, n: moveNumber }); //send the player's move to the opponent
        } else { //if it's the opponent's turn
            const moveMsg = await waitForMessage(['move', 'forfeit'], TURN_TIME_MS + 1000); //wait for the opponent's move or forfeit
            stopCountdown(); //stop the countdown timer
            if (moveMsg === null || moveMsg.type === 'forfeit') { //if the opponent didn't send a move in time or sent a forfeit
                showForfeitResult('No move from your opponent in time. You win!'); //display the forfeit result
                return; //end the game
            }
            index = moveMsg.index; //get the index of the opponent's move
        }

        board[index] = turn; //update the board with the current player's mark
        setCell(index, turn); //update the UI to show the mark on the clicked cell

        moveNumber++;
        turn = (turn === 'X') ? 'O' : 'X'; //switch turns between 'X' and 'O'
    }

    showGameResult(checkWinner(board), myMark); //display the game result when the game is over
}

// Displays the forfeit result message when a player runs out of time or forfeits the game.
function showForfeitResult(message) {
    setLabel('next-lbl', ''); //clear the next turn label
    setLabel('game-over-lbl', message); //display the forfeit result message
}

//show the end-of-game message from the tab's point of view
function showGameResult(winner, myMark) {
    setLabel('next-lbl', ''); //clear the next turn label
    if (winner === 'draw') {
        setLabel('game-over-lbl', "It's a draw!");
    } else if (winner === myMark) {
        setLabel('game-over-lbl', "You win!");
    } else {
        setLabel('game-over-lbl', "You lose.");
    }
}

// Starts a countdown timer for the specified number of milliseconds. Updates the timer label every 0.25 seconds and returns a function to stop the countdown.
function startCountdown(ms) {
    const endTime = Date.now() + ms;
    const show = () => {
        const secondsLeft = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
        setLabel('timer-lbl', secondsLeft); // Update the timer label with the remaining seconds
    };
    show();
    // This will call show every 0.25 seconds
    const interval = setInterval(show, 250);
    return () => {
        // Stops the interval
        clearInterval(interval);
        setLabel('timer-lbl', ''); // Clear the timer label when turn is over
    };
}