import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET() {
  try {
    // Validate env vars
    const apiKey = process.env.TRELLO_API_KEY;
    const token = process.env.TRELLO_TOKEN;
    const boardId = process.env.TRELLO_BOARD_ID;

    const missing = [];
    if (!apiKey) missing.push('TRELLO_API_KEY');
    if (!token) missing.push('TRELLO_TOKEN');
    if (!boardId) missing.push('TRELLO_BOARD_ID');

    if (missing.length > 0) {
      return NextResponse.json(
        {
          ok: false,
          stage: 'env_validation',
          missing,
          message: `Missing environment variables: ${missing.join(', ')}`
        },
        { status: 500 }
      );
    }

    // Step 1: Validate token with /members/me
    const memberUrl = `https://api.trello.com/1/members/me?key=${apiKey}&token=${token}`;
    let memberResponse;
    
    try {
      memberResponse = await fetch(memberUrl);
      
      if (!memberResponse.ok) {
        const details = await memberResponse.text();
        return NextResponse.json(
          {
            ok: false,
            stage: 'members/me',
            status: memberResponse.status,
            statusText: memberResponse.statusText,
            details: details.substring(0, 500),
            keyLast4: apiKey.slice(-4),
            tokenLast6: token.slice(-6)
          },
          { status: memberResponse.status }
        );
      }
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          stage: 'members/me',
          error: 'fetch_failed',
          message: err instanceof Error ? err.message : 'Unknown error'
        },
        { status: 500 }
      );
    }

    const userData = await memberResponse.json();

    // Step 2: Validate board access
    const boardUrl = `https://api.trello.com/1/boards/${boardId}?key=${apiKey}&token=${token}`;
    let boardResponse;

    try {
      boardResponse = await fetch(boardUrl);

      if (!boardResponse.ok) {
        const details = await boardResponse.text();
        return NextResponse.json(
          {
            ok: false,
            stage: 'board',
            status: boardResponse.status,
            statusText: boardResponse.statusText,
            details: details.substring(0, 500),
            boardId,
            keyLast4: apiKey.slice(-4),
            tokenLast6: token.slice(-6)
          },
          { status: boardResponse.status }
        );
      }
    } catch (err) {
      return NextResponse.json(
        {
          ok: false,
          stage: 'board',
          error: 'fetch_failed',
          message: err instanceof Error ? err.message : 'Unknown error'
        },
        { status: 500 }
      );
    }

    const boardData = await boardResponse.json();

    // All checks passed
    return NextResponse.json({
      ok: true,
      tokenValid: true,
      boardValid: true,
      user: {
        id: userData.id,
        username: userData.username,
        fullName: userData.fullName
      },
      board: {
        id: boardData.id,
        name: boardData.name
      },
      debug: {
        keyLast4: apiKey.slice(-4),
        tokenLast6: token.slice(-6),
        boardId
      }
    });

  } catch (error) {
    console.error('Health check error:', error);
    return NextResponse.json(
      {
        ok: false,
        stage: 'server',
        error: error instanceof Error ? error.message : 'Unknown server error',
        stack: error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}
