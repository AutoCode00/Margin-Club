// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title MarginClub
/// @notice Book clubs that happen in the margins: one note per chapter per member,
///         light reactions, and one closing line when the book is done.
/// @dev No tokens, no payments, no owner. Everything written here is public forever;
///      "sealed" notes are a courtesy of the website, not a property of the chain.
///      Length limits are in BYTES and allow four bytes per character, so a 280
///      character note fits in any script. The site enforces the character limits.
contract MarginClub {
    uint8 public constant MAX_CHAPTERS = 40;
    uint8 public constant MAX_MEMBERS = 30;
    uint8 public constant INKS = 6;

    struct Club {
        address starter;
        string title;
        string author;
        string bookRef;
        uint8 chapters;
        uint64 startsOn;
        uint8 pace;
        uint8 members;
        bool closed;
        uint8 finishers;
    }

    struct Member {
        string name;
        uint8 ink;
        bool joined;
        string closing;
        uint8 furthest; // last chapter this member left a note in
    }

    struct Note {
        address by;
        string text;
        uint16 page;
        uint64 at;
        uint16 same;
        uint16 newView;
        bool hidden;
    }

    Club[] public clubs;
    mapping(uint256 => mapping(address => Member)) public memberOf;
    mapping(uint256 => address[]) private list;
    mapping(uint256 => mapping(uint8 => Note[])) private notes;
    mapping(uint256 => mapping(uint8 => mapping(address => bool))) public wrote;
    mapping(bytes32 => bool) private reacted;
    mapping(address => uint256[]) private joinedClubs;
    uint256[] private shelf; // clubs with at least one closing line
    uint256 public totalNotes;

    event Started(uint256 indexed id, address indexed starter, string title);
    event Joined(uint256 indexed id, address indexed member, string name);
    event NoteLeft(uint256 indexed id, uint8 indexed chapter, address indexed by, uint256 index);
    event Reacted(uint256 indexed id, uint8 indexed chapter, uint256 index, address indexed by, bool same);
    event NoteHidden(uint256 indexed id, uint8 indexed chapter, uint256 index, bool hidden);
    event Finished(uint256 indexed id, address indexed member, string closing);
    event ClubClosed(uint256 indexed id);

    error NoSuchClub();
    error NoSuchChapter();
    error NoSuchNote();
    error BadLength();
    error BadInk();
    error BadPace();
    error ClubIsClosed();
    error ClubIsFull();
    error AlreadyJoined();
    error NotAMember();
    error NotTheStarter();
    error AlreadyWrote();
    error AlreadyReacted();
    error OwnNote();
    error AlreadyFinished();
    error LastChapterNeedsANote();

    modifier exists(uint256 id) {
        if (id >= clubs.length) revert NoSuchClub();
        _;
    }

    modifier onlyMember(uint256 id) {
        if (id >= clubs.length) revert NoSuchClub();
        if (!memberOf[id][msg.sender].joined) revert NotAMember();
        _;
    }

    // ------------------------------------------------------------- writing

    function start(
        string calldata title,
        string calldata author,
        string calldata bookRef,
        uint8 chapters,
        uint64 startsOn,
        uint8 pace,
        string calldata name,
        uint8 ink
    ) external returns (uint256 id) {
        _len(title, 1, 480);
        _len(author, 0, 320);
        _len(bookRef, 0, 64);
        if (chapters == 0 || chapters > MAX_CHAPTERS) revert NoSuchChapter();
        if (pace == 0 || pace > MAX_CHAPTERS) revert BadPace();

        id = clubs.length;
        Club storage c = clubs.push();
        c.starter = msg.sender;
        c.title = title;
        c.author = author;
        c.bookRef = bookRef;
        c.chapters = chapters;
        c.startsOn = startsOn;
        c.pace = pace;
        emit Started(id, msg.sender, title);
        _join(id, name, ink);
    }

    function join(uint256 id, string calldata name, uint8 ink) external exists(id) {
        if (clubs[id].closed) revert ClubIsClosed();
        if (clubs[id].members >= MAX_MEMBERS) revert ClubIsFull();
        if (memberOf[id][msg.sender].joined) revert AlreadyJoined();
        _join(id, name, ink);
    }

    /// @notice Late notes are welcome, even after the club has closed.
    function leaveNote(uint256 id, uint8 chapter, string calldata text, uint16 page) external onlyMember(id) {
        if (chapter == 0 || chapter > clubs[id].chapters) revert NoSuchChapter();
        if (wrote[id][chapter][msg.sender]) revert AlreadyWrote();
        _len(text, 1, 1120);

        wrote[id][chapter][msg.sender] = true;
        Note storage n = notes[id][chapter].push();
        n.by = msg.sender;
        n.text = text;
        n.page = page;
        n.at = uint64(block.timestamp);
        Member storage m = memberOf[id][msg.sender];
        if (chapter > m.furthest) m.furthest = chapter;
        totalNotes++;
        emit NoteLeft(id, chapter, msg.sender, notes[id][chapter].length - 1);
    }

    /// @param same true for "Same", false for "Never saw it that way"
    function react(uint256 id, uint8 chapter, uint256 index, bool same) external onlyMember(id) {
        Note storage n = _note(id, chapter, index);
        if (n.hidden) revert NoSuchNote();
        if (n.by == msg.sender) revert OwnNote();
        bytes32 key = _key(id, chapter, index, msg.sender);
        if (reacted[key]) revert AlreadyReacted();
        reacted[key] = true;
        if (same) n.same++;
        else n.newView++;
        emit Reacted(id, chapter, index, msg.sender, same);
    }

    /// @notice Asks the site not to show a note. The text stays on the chain.
    function hideNote(uint256 id, uint8 chapter, uint256 index, bool hidden) external exists(id) {
        if (clubs[id].starter != msg.sender) revert NotTheStarter();
        _note(id, chapter, index).hidden = hidden;
        emit NoteHidden(id, chapter, index, hidden);
    }

    /// @notice One closing line per member. The first puts the book on the shelf;
    ///         when everyone has written theirs the club closes by itself.
    function finish(uint256 id, string calldata closing) external onlyMember(id) {
        Club storage c = clubs[id];
        Member storage m = memberOf[id][msg.sender];
        if (bytes(m.closing).length != 0) revert AlreadyFinished();
        if (!wrote[id][c.chapters][msg.sender]) revert LastChapterNeedsANote();
        _len(closing, 1, 560);
        m.closing = closing;
        if (c.finishers == 0) shelf.push(id);
        c.finishers++;
        emit Finished(id, msg.sender, closing);
        if (c.finishers == c.members && !c.closed) {
            c.closed = true;
            emit ClubClosed(id);
        }
    }

    /// @notice Stops new people joining. Members can still write and finish.
    function closeClub(uint256 id) external exists(id) {
        if (clubs[id].starter != msg.sender) revert NotTheStarter();
        if (clubs[id].closed) revert ClubIsClosed();
        clubs[id].closed = true;
        emit ClubClosed(id);
    }

    // ------------------------------------------------------------- reading

    function total() external view returns (uint256) {
        return clubs.length;
    }

    function stats() external view returns (uint256 clubCount, uint256 noteCount, uint256 finishedBooks) {
        return (clubs.length, totalNotes, shelf.length);
    }

    function getClub(uint256 id) external view exists(id) returns (Club memory) {
        return clubs[id];
    }

    function notesOf(uint256 id, uint8 chapter) external view exists(id) returns (Note[] memory) {
        return notes[id][chapter];
    }

    function membersOf(uint256 id) external view exists(id) returns (address[] memory who, Member[] memory members) {
        who = list[id];
        members = new Member[](who.length);
        for (uint256 i; i < who.length; i++) members[i] = memberOf[id][who[i]];
    }

    /// @notice Notes per chapter; index 0 is chapter 1.
    function noteCounts(uint256 id) external view exists(id) returns (uint16[] memory counts) {
        uint8 n = clubs[id].chapters;
        counts = new uint16[](n);
        for (uint8 i; i < n; i++) counts[i] = uint16(notes[id][i + 1].length);
    }

    function reactedOf(uint256 id, uint8 chapter, address who) external view exists(id) returns (bool[] memory done) {
        uint256 n = notes[id][chapter].length;
        done = new bool[](n);
        for (uint256 i; i < n; i++) done[i] = reacted[_key(id, chapter, i, who)];
    }

    function clubsOf(address who) external view returns (uint256[] memory) {
        return joinedClubs[who];
    }

    /// @notice Newest first. `skip` items are passed over, at most `limit` returned.
    function latest(uint256 skip, uint256 limit) external view returns (uint256[] memory ids, Club[] memory page) {
        uint256 n = _window(clubs.length, skip, limit);
        ids = new uint256[](n);
        page = new Club[](n);
        for (uint256 i; i < n; i++) {
            ids[i] = clubs.length - 1 - skip - i;
            page[i] = clubs[ids[i]];
        }
    }

    /// @notice Clubs with a closing line, newest first.
    function finishedClubs(uint256 skip, uint256 limit) external view returns (uint256[] memory ids, Club[] memory page) {
        uint256 n = _window(shelf.length, skip, limit);
        ids = new uint256[](n);
        page = new Club[](n);
        for (uint256 i; i < n; i++) {
            ids[i] = shelf[shelf.length - 1 - skip - i];
            page[i] = clubs[ids[i]];
        }
    }

    // ------------------------------------------------------------- inside

    function _join(uint256 id, string calldata name, uint8 ink) private {
        _len(name, 1, 96);
        if (ink >= INKS) revert BadInk();
        Member storage m = memberOf[id][msg.sender];
        m.name = name;
        m.ink = ink;
        m.joined = true;
        list[id].push(msg.sender);
        joinedClubs[msg.sender].push(id);
        clubs[id].members++;
        emit Joined(id, msg.sender, name);
    }

    function _note(uint256 id, uint8 chapter, uint256 index) private view returns (Note storage) {
        if (index >= notes[id][chapter].length) revert NoSuchNote();
        return notes[id][chapter][index];
    }

    function _key(uint256 id, uint8 chapter, uint256 index, address who) private pure returns (bytes32) {
        return keccak256(abi.encode(id, chapter, index, who));
    }

    function _window(uint256 length, uint256 skip, uint256 limit) private pure returns (uint256) {
        if (skip >= length) return 0;
        uint256 left = length - skip;
        return left < limit ? left : limit;
    }

    function _len(string calldata s, uint256 min, uint256 max) private pure {
        uint256 n = bytes(s).length;
        if (n < min || n > max) revert BadLength();
    }
}
