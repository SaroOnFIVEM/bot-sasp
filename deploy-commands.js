const { REST, Routes, SlashCommandBuilder } = require('discord.js');
require('dotenv').config();

const commands = [
  new SlashCommandBuilder()
    .setName('pdc-setup')
    .setDescription('Envoie le message de création de session PDC dans le salon configuré.')
    .toJSON(),
];

const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log('Déploiement des commandes (/) ...');

    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands },
    );

    console.log('Commandes (/) déployées avec succès.');
  } catch (error) {
    console.error(error);
  }
})();