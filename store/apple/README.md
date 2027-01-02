# The App Store page

What goes into [App Store Connect](https://appstoreconnect.apple.com/apps), where the page is filled in by hand. The words are in `listing`, one file for each language (`npm test` checks the lengths, and that no other store or missing feature is named). The pictures are in `pictures`, in the size Apple asks for (1206 x 2622). `npm run store -- --iphone --save` makes them again, and in `out/store/iphone` once more in the largest size (1320 x 2868), which can be added. They are in English, and Apple shows them everywhere until another language has its own: `--lang all` makes the same eight in all 16.

| Field | Answer |
|---|---|
| Name | Streakbound |
| Bundle ID | `com.bimzy27.streakbound` |
| Primary language | English (U.S.) |
| Category | Games (Role Playing, Casual), second Health & Fitness |
| Price | Free, no in-app purchases |
| Privacy policy | https://streakbound.com/privacypolicy.html |
| Support address | https://streakbound.com/, mail to streakbound@gmail.com |
| Encryption | Only what the system brings (HTTPS), so no papers |

## Age rating

These answers lead to 13+ by [Apple's table](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions). The privacy policy says the app is made for adults, so a higher rating can be picked by hand.

| Question | Answer | Why |
|---|---|---|
| Cartoon or fantasy violence | Frequent | the fight never stops |
| Contests | Frequent | leaderboard, weekly challenge, raid |
| Health or wellness topics | Yes | calories, weight and training, for whoever wants them |
| User-generated content | Yes | player and clan names (public clans are listed by name), and habits shown to friends |
| Social media, messaging and chat | No | there is no feed and nobody can write to anybody |
| Loot boxes | No | chests are only earned, never sold |
| Gambling, simulated gambling | No | |
| Medical or treatment information | No | |
| Everything else | No or none | |

## App privacy

Nothing is used for tracking. The same list stands in `ios/App/App/PrivacyInfo.xcprivacy`: change both, and the privacy policy.

| Data | Linked to the person | What for |
|---|---|---|
| Email address | Yes | App functionality |
| Name (only when signing in with Google) | Yes | App functionality |
| User ID | Yes | App functionality |
| Health (food, weight) | Yes | App functionality |
| Fitness (workouts) | Yes | App functionality |
| Gameplay content | Yes | App functionality, analytics |
| Other user content (habits, player name) | Yes | App functionality |
| Product interaction (a few numbers a day) | Yes | Analytics |
| Crash data | No | App functionality |

## Notes for the review

> Streakbound works without an account: tap "Create your hero", choose one, and add any habit. Finishing a habit on Today strengthens the hero in the fight above it.
>
> Everything is inside the app and works offline: the game, the art, the sound and all data. Reminders use local notifications. Speaking a meal uses Apple's speech recognition, after asking.
>
> An account is only needed to use a second device and for the leaderboard, friends and clans. Sign in with Apple and with Google are both offered. The account is deleted in Settings, under Account.
>
> Player names and clan names are checked against a list of barred words. Players can be reported from their profile and clans from their own page, also those in the list of public clans. Any player can be hidden and friends can be blocked, and a clan you reported is no longer shown to you.
>
> Nothing is sold. Chests, gems and tokens are only earned by keeping habits.
