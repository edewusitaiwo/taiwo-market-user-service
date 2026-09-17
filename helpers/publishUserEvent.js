import { EXCHANGE_NAME, getChannel } from '../utils/rabbitmq.js';

export const publishUserEvent = (routingKey, data) => {
  const channel = getChannel();

  if (!channel) {
    throw new Error('Rabbit channel has not been initialized');
  }

  channel.publish(
    EXCHANGE_NAME,
    routingKey,
    Buffer.from(
      JSON.stringify({
        user: data.user || data._id,
        name: data.name,
        email: data.email,
        resetURL: data.resetURL,
      }),
    ),
  );
};
