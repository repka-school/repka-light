// Pick one recognizable scene or object per lesson from the English course pack.
const englishPictures = {
  hello: "classroom-greeting",
  school: "bag",
  colours: "ball",
  numbers: "quick-five-counters",
  pets: "cat",
  family: "family-album",
  food: "apple",
  play: "pool-friend",
  where: "ball-in-box",
  picnic: "picnic-share",
  classroom: "classroom-room",
  body: "body-touch-nose",
  clothes: "clothes-rail",
  feelings: "feelings-faces",
  home: "home-visit",
  meals: "meals-breakfast",
  "school-trail": "school-listen-song",
  day: "quick-day-night",
  age: "age-eight",
  toys: "quick-item-robot",
  outside: "outside-park",
  "home-trail": "day-leaving",
  transport: "quick-item-bus",
  help: "quick-help-repeat",
  party: "birthday-cake",
  "friends-trail": "quick-item-game",
};

export function lessonPictureFile(pack, course, lesson) {
  if (pack === "english-2" && course === "english-2" && Object.hasOwn(englishPictures, lesson)) {
    return `images/${englishPictures[lesson]}.png`;
  }
}
