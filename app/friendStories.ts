// Tape codes depend on the order of the stories, scenes and choices.
export const friendStories: {
  title: string
  audience: string
  opening: string
  scenes: [string, string, string][]
}[] = [
  {
    title: 'One More Stop',
    audience: 'A close friend',
    opening: 'You’ve seen me try to be on time. I bet you get the first one.',
    scenes: [
      ['My train leaves in six minutes. What am I doing?', 'Buying a pretzel', 'Already on board'],
      ['My bag tips over. What hits the floor first?', 'Old receipts', 'Emergency snacks'],
      ['We get the giggles in the quiet car. I try to…', 'Avoid your eyes', 'Make it worse'],
      ['The moon fills the window. I take a photo of…', 'You looking at it', 'The moon'],
      ['You ask me for advice. Where do I start?', 'Ten more questions', 'A plan of action'],
      ['My stop is next, but you’re mid-story. I’ll…', 'Call from the street', 'Ride one more stop'],
    ],
  },
  {
    title: 'Our Old Table',
    audience: 'Someone you miss',
    opening: 'It’s been a while. I wonder how well you still know me.',
    scenes: [
      ['I finally break the silence. What do I send?', 'An old photo', '“Free tonight?”'],
      ['Our old café is still open. Where do I sit?', 'In our usual spot', 'Somewhere new'],
      ['My old order is gone from the menu. I…', 'Get what you get', 'Ask for it anyway'],
      ['The jukebox knows our past. I put on…', 'The song we ruined', 'The one that hurts'],
      ['You ask what I miss most. I tell you about…', 'The big nights out', 'The walks home'],
      ['We can call our younger selves. What do I say?', '“Take the chance.”', '“Take your time.”'],
    ],
  },
  {
    title: 'Lights Out',
    audience: 'A sibling',
    opening: 'We grew up in the same house. Let’s see if we remember the same kid.',
    scenes: [
      ['We’re kids again. I’m awake past bedtime with…', 'A book and a torch', 'A stash of sweets'],
      ['I hear footsteps in the hall. What do I do?', 'Fake a snore', 'Whisper “Act normal”'],
      ['We split the last slice of cake. My method?', 'Get a ruler', 'Cut it by eye'],
      ['The remote is missing. Where do I look first?', 'Under the cushions', 'Under you'],
      ['We find an old home video. Which bit do I replay?', 'Our dance routine', 'A voice off camera'],
      ['The house lets me keep one sound. I choose…', 'Keys in the door', 'Us stifling giggles'],
    ],
  },
  {
    title: 'Half Past Shy',
    audience: 'A crush or date',
    opening: 'I want to know if you can tell when I’m flirting.',
    scenes: [
      ['I’m ten minutes early for our date. Where am I?', 'At the table', 'Walking the block'],
      ['What gives away that I like you?', 'I tease you', 'I get very polite'],
      ['We both reach for the last fry. I…', 'Race you for it', 'Split it in two'],
      ['A slow song plays in the empty lift. My move?', 'Sing the high part', 'Offer you my hand'],
      ['I want to stay out longer. What do I suggest?', 'A walk by the river', 'Dessert somewhere'],
      ['We say goodnight. When do I text you?', 'Before I get home', 'Over morning coffee'],
    ],
  },
  {
    title: 'Still Awake',
    audience: 'A night owl',
    opening: 'If you’re still awake, I made you something for the next minute.',
    scenes: [
      ['It’s 2 a.m. I’m six tabs deep in…', 'An unsolved mystery', 'A trip I might take'],
      ['You text “Awake?” What do you get back?', 'A photo of my snack', 'A call'],
      ['The radio host takes requests. I ask for…', 'The saddest song', 'A kitchen dance hit'],
      ['My best idea all week just hit me. I…', 'Write it down', 'Trust my memory'],
      ['I can borrow an hour from tomorrow. I spend it…', 'Finishing something', 'Starting something'],
      ['The birds start singing. How do I feel?', 'I won the night', 'I lost the day'],
    ],
  },
]
