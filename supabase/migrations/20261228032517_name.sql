-- Players may not call themselves after the game. It has a new name since the list was first filled.
delete from private.barred_names where word like 'streakb%';
insert into private.barred_names (word, whole) values ('streakbound', false);
