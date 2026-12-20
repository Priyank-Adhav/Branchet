package dev.resumegit.workspace.compile;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
@Profile("api")
public class CompileTopicConfiguration {
    @Bean
    NewTopic compileRequestsTopic(
            @Value("${resume.compile.request-topic}") String topic,
            @Value("${resume.compile.worker.concurrency:2}") int concurrency) {
        return TopicBuilder.name(topic).partitions(concurrency).replicas(1).build();
    }
}
