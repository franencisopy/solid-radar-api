import { NextResponse } from 'next/server';

export async function GET() {
  const TRELLO_API_KEY = process.env.TRELLO_API_KEY;
  const TRELLO_TOKEN = process.env.TRELLO_TOKEN;
  const TRELLO_BOARD_ID = process.env.TRELLO_BOARD_ID;

  console.log('🔍 Testing Trello Connection');
  console.log('API Key:', TRELLO_API_KEY ? `${TRELLO_API_KEY.substring(0, 8)}...` : 'MISSING');
  console.log('Token:', TRELLO_TOKEN ? `${TRELLO_TOKEN.substring(0, 10)}...` : 'MISSING');
  console.log('Board ID:', TRELLO_BOARD_ID || 'MISSING');

  if (!TRELLO_API_KEY || !TRELLO_TOKEN || !TRELLO_BOARD_ID) {
    return NextResponse.json({
      error: 'Missing credentials',
      hasApiKey: !!TRELLO_API_KEY,
      hasToken: !!TRELLO_TOKEN,
      hasBoardId: !!TRELLO_BOARD_ID,
    }, { status: 500 });
  }

  try {
    // Test 1: Get board info
    const boardUrl = `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}`;
    console.log('Testing board URL:', boardUrl.replace(TRELLO_TOKEN, 'TOKEN').replace(TRELLO_API_KEY, 'KEY'));
    
    const boardResponse = await fetch(boardUrl);
    const boardData = await boardResponse.json();
    
    if (!boardResponse.ok) {
      return NextResponse.json({
        error: 'Board access failed',
        status: boardResponse.status,
        message: boardData,
        url: boardUrl.replace(TRELLO_TOKEN, 'TOKEN').replace(TRELLO_API_KEY, 'KEY')
      }, { status: boardResponse.status });
    }

    // Test 2: Get members
    const membersUrl = `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/members?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}`;
    const membersResponse = await fetch(membersUrl);
    const members = await membersResponse.json();

    // Test 3: Get cards
    const cardsUrl = `https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/cards?key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}`;
    const cardsResponse = await fetch(cardsUrl);
    const cards = await cardsResponse.json();

    return NextResponse.json({
      success: true,
      board: {
        id: boardData.id,
        name: boardData.name,
        url: boardData.url,
      },
      members: members.map((m: any) => ({ id: m.id, name: m.fullName })),
      cardsCount: cards.length,
      message: 'Trello connection successful!'
    });

  } catch (error: any) {
    return NextResponse.json({
      error: 'Connection failed',
      message: error.message,
      details: error.toString()
    }, { status: 500 });
  }
}
