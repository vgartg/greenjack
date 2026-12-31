import { got } from '../steps';
import { ends } from '../../city/gear';
import { notFound, text } from '../../net/http';
import { graphql } from '../../net/graphql';
import type { Mission } from '../types';

export const rubbish: Mission = {
  id: 'rubbish',
  title: { en: 'Collection day', ru: 'День вывоза' },
  weakness: { name: { en: 'Open GraphQL schema with an unprotected mutation', ru: 'Открытая схема GraphQL и незащищённая мутация' }, cwe: 862 },
  brief: {
    en: 'Nobody looks at a rubbish truck. It stops in the middle of a narrow street, and the whole street waits. The waste company has a small app for residents that only shows when the truck comes. Tonight it should come when you like.',
    ru: 'На мусоровоз никто не смотрит. Он встаёт посреди узкой улицы, и вся улица ждёт. У конторы есть приложение для жильцов, которое умеет только показывать, когда приедет машина. Сегодня она должна приехать, когда нужно тебе.',
  },
  known: [
    {
      en: `The app asks: {{curl -d '{"query":"{ nextTruck(street: \\"M-14:M-15\\") }"}' http://waste.zaton.test/graphql}}`,
      ru: `Приложение спрашивает: {{curl -d '{"query":"{ nextTruck(street: \\"M-14:M-15\\") }"}' http://waste.zaton.test/graphql}}`,
    },
    {
      en: 'A truck needs a while to arrive and then blocks its side of the street for 24 seconds. M-14:M-15 is the way from M-14 to M-15.',
      ru: 'Мусоровозу нужно время доехать, потом он на 24 секунды перекрывает свою сторону улицы. M-14:M-15 — это путь от M-14 к M-15.',
    },
    { en: 'There are three trucks. Order the first before the car leaves.', ru: 'Машин три. Первую заказывай ещё до выезда.' },
  ],
  hints: [
    {
      en: 'GraphQL can describe itself. Ask it for {{__schema}} the way the app asks for a truck.',
      ru: 'GraphQL умеет описывать сам себя. Спроси у него {{__schema}} так же, как приложение спрашивает про машину.',
    },
    {
      en: `{{curl -d '{"query":"{ __schema }"}' http://waste.zaton.test/graphql}} lists a mutation the app never uses. A mutation starts with the word mutation.`,
      ru: `{{curl -d '{"query":"{ __schema }"}' http://waste.zaton.test/graphql}} покажет мутацию, которой приложение не пользуется. Запрос с ней начинается со слова mutation.`,
      done: got(/orderTruck/),
    },
    {
      en: `{{curl -d '{"query":"mutation { orderTruck(street: \\"M-14:M-15\\") }"}' http://waste.zaton.test/graphql}}`,
      ru: `{{curl -d '{"query":"mutation { orderTruck(street: \\"M-14:M-15\\") }"}' http://waste.zaton.test/graphql}}`,
    },
  ],
  route: ['W3', 'M-19', 'M-20', 'M-14', 'M-15', 'M-16', 'M-17', 'M-23', 'M-24', 'M-30', 'S5'],
  from: { kind: 'bank', name: { en: 'Savings bank', ru: 'Сберкасса' } },
  to: { kind: 'scrapyard', name: { en: 'Scrapyard', ru: 'Автосвалка' } },
  seed: 11,
  chase: { patrols: [{ gate: 'N4', after: 2 }, { gate: 'N3', after: 4 }] },
  gear: { trucks: 3 },
  lesson: {
    en: 'An app shows what it needs, the schema shows what there is. Ask every GraphQL address for its schema first, then read the mutations. If the schema is closed, spelling mistakes help: many servers suggest the right name.',
    ru: 'Приложение показывает то, что нужно ему, а схема — всё, что есть. У каждого адреса GraphQL сначала спрашивай схему, потом читай мутации. Если схема закрыта, помогают опечатки: многие серверы подсказывают верное имя.',
  },
  fix: {
    ask: { en: 'What closes the hole?', ru: 'Что закроет дыру?' },
    options: [
      {
        code: `new GraphQLServer({ introspection: false })`,
        why: {
          en: 'Worth doing, but the mutation still obeys everybody who has heard its name.',
          ru: 'Сделать стоит, но мутация всё ещё слушается любого, кто узнал её имя.',
        },
      },
      {
        code: `orderTruck: (args, { user }) => {
  if (user?.role !== 'planner') throw new Forbidden()
  return plan(args.street)
}`,
        ok: true,
        why: {
          en: 'The check sits in the operation itself, whichever way the request has come. Closing the schema is a bonus.',
          ru: 'Проверка стоит в самой операции, каким бы путём запрос ни пришёл. Закрытая схема — приятное дополнение.',
        },
      },
      {
        code: `// only our app may talk to us
if (!req.headers['user-agent'].startsWith('ZatonWaste/')) {
  return forbidden()
}`,
        why: { en: 'curl -A ZatonWaste/2.1 and you are the app.', ru: 'curl -A ZatonWaste/2.1 — и ты уже приложение.' },
      },
    ],
  },
  create: () => ({
    hosts: {
      'waste.zaton.test': (req, ctx) => {
        if (req.path === '/') return text(200, 'Zaton Waste. Get our app!\nPOST /graphql');
        if (req.path !== '/graphql') return notFound();
        return graphql(
          req,
          [{ name: 'nextTruck', args: ['street: String!'], about: 'when the truck comes', run: ({ street }) => (street ? 'on Thursday' : new Error('need street')) }],
          [
            {
              name: 'orderTruck',
              args: ['street: String!'],
              about: 'for planners: send a truck now',
              run: ({ street = '' }) => {
                if (ends(street).length !== 2) return new Error('street looks like M-14:M-15');
                const outcome = ctx.act('truck', street);
                if (outcome === 'none') return new Error(`no street ${street}`);
                return outcome === 'busy' ? new Error('no free truck, or one is there already') : { street, truck: 'on its way' };
              },
            },
          ],
        );
      },
    },
  }),
};
